import { db, read, demo, check, validateRefs } from "../db/localDb";
import { names, type State } from "../types/database";
import { validateTree } from "./tree";
import type { Link, Snapshot } from "./projection";
const production =
  "https://lwfxlmapvpizvorsevev.supabase.co/functions/v1/yeshiva-sync";
export const endpoint = import.meta.env?.VITE_OPS_EDGE || production;
const publicKey = "sb_publishable_-sTyHTbQDZ9K1ThwUkEC8g_e6jMGNJW";
export const site = "https://yossiyosko-lgtm.github.io/yeshiva-ops/";
const keyName =
  "ops-owner-v1-" +
  endpoint +
  (import.meta.env?.VITE_OPS_SPACE === "qa" ? "-qa" : "");
const cacheName = keyName + "-shares";
const vault = () => db.table("cloud_meta");
export const cloudEvents = new EventTarget();
export const owner = () =>
  demo || !endpoint ? "" : localStorage.getItem(keyName) || "";
export const cloudLinks = (): Link[] =>
  JSON.parse(localStorage.getItem(cacheName) || "[]");
type Result = {
  state?: State | null;
  version: number;
  links?: Link[];
  data: Snapshot;
};
export async function cloudCall(
  body: Record<string, unknown>,
): Promise<Result> {
  check(endpoint, "שירות הסנכרון אינו מוגדר");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(endpoint === production ? { apikey: publicKey } : {}),
      },
      body: JSON.stringify({
        ...body,
        workspace: import.meta.env.VITE_OPS_SPACE === "qa" ? "qa" : "live",
      }),
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!r.ok)
      throw Error(
        (
          {
            400: "הנתונים לא תקינים או שהשירות אינו זמין",
            403: "מפתח לא תקין או שאין הרשאה",
            404: "הקישור בוטל או לא קיים",
            409: "בוצע שינוי מקביל. יש לרענן ולנסות שוב",
            413: "המידע גדול מדי לסנכרון. הנתונים נשמרו במכשיר",
          } as Record<number, string>
        )[r.status] || "שירות הסנכרון אינו זמין",
      );
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const blank = (s: State) =>
  s.audit_logs.every((x) => x.action === "אתחול") &&
  names.every(
    (k) => k === "audit_logs" || k === "checklist_templates" || !s[k].length,
  );
export class Collision extends Error {
  constructor() {
    super("שינויים סותרים בשני מכשירים. הסנכרון מושהה עד לבחירת עותק.");
  }
}
export function combine(
  base: State | undefined,
  local: State,
  remote: State,
): State {
  if (!base && blank(local)) return remote;
  if (!base && blank(remote)) return local;
  const result = {} as State;
  for (const k of names) {
    const rows = (s?: State) =>
      new Map<string, { id: string }>((s?.[k] || []).map((x) => [x.id, x]));
    const b = rows(base),
      l = rows(local),
      r = rows(remote);
    const out: { id: string }[] = [];
    for (const id of new Set([...l.keys(), ...r.keys(), ...b.keys()])) {
      const a = l.get(id),
        c = r.get(id),
        prior = b.get(id);
      if (!same(a, c) && !same(a, prior) && !same(c, prior))
        throw new Collision();
      const v = same(a, prior) ? c : a;
      if (v) out.push(v);
    }
    Object.assign(result, { [k]: out.sort((a, b) => (a.id < b.id ? -1 : 1)) });
  }
  result.audit_logs.sort((a, b) => b.created_at!.localeCompare(a.created_at!));
  try {
    validateTree(result);
    validateTree({ ...result, inventory_folders: result.checklist_folders });
    validateRefs(result);
  } catch {
    throw new Collision();
  }
  return result;
}
type Base = { id: string; version: number; state: State };
export let status = "שמירה מקומית";
export let conflict = false;
function announce(text: string) {
  status = text;
  cloudEvents.dispatchEvent(new Event("update"));
}
function cache(links: Link[]) {
  localStorage.setItem(cacheName, JSON.stringify(links));
  cloudEvents.dispatchEvent(new Event("links"));
}
export async function connect(secret: string) {
  check(
    !demo && /^[a-f0-9]{64}$/.test(secret),
    "יש להזין מפתח ניהול תקין בנתוני הישיבה",
  );
  await cloudCall({ op: "sync", owner: secret, version: -1 });
  localStorage.setItem(keyName, secret);
  location.reload();
}
export function disconnect() {
  localStorage.removeItem(keyName);
  localStorage.removeItem(cacheName);
  location.reload();
}
async function locked<T>(job: () => Promise<T>): Promise<T> {
  return navigator.locks
    ? navigator.locks.request("ops-live-sync", job)
    : job();
}
async function reconcile(choice?: "local" | "remote") {
  const secret = owner();
  check(secret, "יש לחבר את המכשיר");
  const meta: Base | undefined = await vault().get(keyName);
  const remote = await cloudCall({
    op: "sync",
    owner: secret,
    version: choice ? -1 : (meta?.version ?? -1),
  });
  check(owner() === secret);
  const local = await read();
  if (remote.links) cache(remote.links);
  const cloud = remote.state === undefined ? meta?.state : remote.state;
  if (choice && cloud)
    await vault().put({ id: "backup-" + Date.now(), local, cloud });
  const next =
    !cloud || choice === "local"
      ? local
      : choice === "remote"
        ? cloud
        : combine(meta?.state, local, cloud);
  const write = !cloud || !same(next, cloud);
  const result = write
    ? await cloudCall({
        op: "write",
        owner: secret,
        state: next,
        version: remote.version,
      })
    : remote;
  check(owner() === secret);
  if (meta?.version !== result.version || !same(local, next)) {
    await db.transaction("rw", db.tables, async () => {
      const current = await read();
      check(same(current, local), "נוסף שינוי במכשיר. הסנכרון ינסה שוב");
      for (const k of names) {
        if (same(next[k], local[k])) continue;
        const ids = new Set(next[k].map((r) => r.id));
        await db
          .table(k)
          .bulkDelete(local[k].filter((r) => !ids.has(r.id)).map((r) => r.id));
        await db.table(k).bulkPut(next[k]);
      }
      await vault().put({ id: keyName, version: result.version, state: next });
    });
  }
  conflict = false;
  announce(
    "סונכרן ב־" +
      new Date().toLocaleTimeString("he-IL", {
        hour: "2-digit",
        minute: "2-digit",
      }),
  );
  return result.version;
}
export async function sync(choice?: "local" | "remote") {
  if (!owner() || (conflict && !choice)) return;
  try {
    await locked(() => reconcile(choice));
  } catch (e) {
    conflict = e instanceof Collision;
    announce(
      e instanceof TypeError ? "אין חיבור · נשמר במכשיר" : (e as Error).message,
    );
  }
}
export async function manage(link: Link, op: "create" | "update" | "revoke") {
  return locked(async () => {
    const previous = cloudLinks().find((x) => x.token === link.token);
    if (op === "revoke") {
      const current = await cloudCall({
        op: "sync",
        owner: owner(),
        version: -1,
      });
      const res = await cloudCall({
        op,
        owner: owner(),
        token: link.token,
        version: current.version,
      });
      cache(res.links!);
      return 0;
    }
    const version = await reconcile();
    check(
      same(
        previous,
        cloudLinks().find((x) => x.token === link.token),
      ),
      "הרשאות הקישור השתנו. יש לפתוח שוב",
    );
    const res = await cloudCall({
      op,
      owner: owner(),
      token: link.token,
      link,
      version,
    });
    cache(res.links!);
    return 0;
  });
}
