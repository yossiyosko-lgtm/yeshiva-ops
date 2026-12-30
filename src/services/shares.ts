import { demo, change, read, check } from "../db/localDb";
import {
  project,
  applyField,
  type Link,
  type Snapshot,
  type Patch,
} from "./projection";
export * from "./projection";
import { cloudCall, cloudLinks, owner, manage, site } from "./cloud";
export async function request(
  token: string,
  op: string,
  extra: Record<string, unknown> = {},
) {
  if (token.startsWith("c-"))
    return {
      ...(await cloudCall({ token: token.slice(2), op, ...extra })),
      changes: [] as Patch[],
    };
  const response = await fetch(new URL("api/links", location.href), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, op, ...extra }),
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "הנתונים השתנו, יש לנסות שוב"
        : response.status === 404
          ? "הקישור אינו פעיל או ששירות השיתוף לא מחובר"
          : response.status === 403
            ? "אין הרשאה לפעולה"
            : response.status === 400
              ? "ערך לא תקין"
              : "שירות השיתוף אינו זמין",
    );
  return (await response.json()) as {
    version: number;
    data: Snapshot;
    changes: Patch[];
  };
}
const storage = "ops-links-" + (demo ? "demo" : "live");
export function links(): Link[] {
  if (owner()) return cloudLinks();
  return JSON.parse(localStorage.getItem(storage) || "[]");
}
function store(items: Link[]) {
  localStorage.setItem(storage, JSON.stringify(items));
}
const published = new Map<string, string>();
async function apply(l: Link, changes: Patch[]) {
  let conflicts = 0;
  await change(
    "products",
    l.token.slice(0, 8),
    "עריכה מקישור",
    (state) => {
      const rows = new Map(
        project(state, l)
          .sections.flatMap((x) => x.rows)
          .map((x) => [x.key, x]),
      );
      for (const { key, field, old, value } of changes) {
        const row = rows.get(key);
        if (!row || !row.allow.includes(field) || row.fields[field] !== old) {
          conflicts++;
          continue;
        }
        applyField(state, l, key, field, value);
      }
    },
    l.name,
  );
  return conflicts;
}
export async function saveLink(l: Link, create = false, manual = false) {
  check(l.name.trim() && l.pages.length, "יש לבחור שם ולפחות דף אחד");
  if (owner()) return manage(l, create ? "create" : "update");
  const { admin, token } = l;
  let version = 0,
    conflicts = 0;
  if (!create) {
    const res = await request(token, "pull", { admin });
    version = res.version;
    const prior = links().find((x) => x.token === token);
    check(prior, "הקישור אינו קיים");
    if (!manual && JSON.stringify(l) !== JSON.stringify(prior)) return 0;
    if (res.changes.length) conflicts = await apply(prior, res.changes);
    else if (
      !manual &&
      published.get(token) === (await read()).audit_logs[0]?.id
    )
      return 0;
  }
  const state = await read(),
    data = project(state, l);
  await request(token, create ? "create" : "publish", { admin, version, data });
  published.set(token, state.audit_logs[0]?.id);
  if (manual || create) store([...links().filter((x) => x.token !== token), l]);
  return conflicts;
}
export async function revoke(l: Link) {
  if (owner()) {
    await manage(l, "revoke");
    return;
  }
  await request(l.token, "revoke", { admin: l.admin });
  store(links().filter((x) => x.token !== l.token));
}
export const shareURL = (l: Link) =>
  owner()
    ? site + "#share=c-" + l.token
    : new URL("./#share=" + l.token, location.href).href;
