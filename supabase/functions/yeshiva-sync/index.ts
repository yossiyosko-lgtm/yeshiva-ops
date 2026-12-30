import {
  project,
  applyField,
  type Link,
} from "../../../src/services/projection";
import { names, type State } from "../../../src/types/database";
import { validateTree } from "../../../src/services/tree";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type,apikey",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
const reply = (status: number, value: unknown = {}) =>
  new Response(JSON.stringify(value), { headers, status });
const valid = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const digest = async (v: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
function patch(
  state: State,
  link: Link,
  key: string,
  field: string,
  value: string,
) {
  const [page, uid] = key.split("/");
  const table = (
    {
      1: "products",
      2: "orders",
      3: "shopping_list",
      4: "tickets",
      5: "checklist_templates",
      6: "suppliers",
      8: "notes",
    } as const
  )[+page];
  if (!table) throw Error();
  const row = state[table].find((x) => x.id === uid);
  if (!row) throw Error();
  const entry = { key: table, id: uid, value: structuredClone(row) };
  const count = state.inventory_movements.length;
  applyField(state, link, key, field, value);
  const old_data: any[] = [entry],
    new_data: any[] = [{ ...entry, value: structuredClone(row) }];
  for (const m of state.inventory_movements.slice(count)) {
    old_data.push({ key: "inventory_movements", id: m.id, value: null });
    new_data.push({ key: "inventory_movements", id: m.id, value: m });
  }
  const created_at = new Date(
    Math.max(
      Date.now(),
      Date.parse(state.audit_logs[0]?.created_at || "1970-01-01") + 1,
    ),
  ).toISOString();
  state.audit_logs.unshift({
    id: crypto.randomUUID(),
    action: "עריכה מקישור",
    entity_id: uid,
    entity_type: table,
    actor: "user",
    reason: link.name,
    old_data,
    new_data,
    created_at,
  });
}
export async function handle(
  req: Request,
  storage: (
    workspace: string,
    version?: number,
    payload?: string,
    head?: boolean,
  ) => Promise<any>,
) {
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  try {
    const body = await req.json(),
      { op, owner, token, version, field, key, value } = body;
    const guest = op === "read" || op === "edit";
    if (!valid(guest ? token : owner)) return reply(403);
    const workspace = body.workspace === "qa" ? "qa" : "live";
    const head = await storage(workspace, undefined, undefined, true);
    if (!head || (!guest && (await digest(owner)) !== head.owner_hash))
      return reply(403);
    if (op === "sync" && version === head.version)
      return reply(200, { version });
    const record = await storage(workspace);
    if (!record || record.owner_hash !== head.owner_hash) return reply(403);
    const data: { state: State | null; links: Link[] } = JSON.parse(
      record.payload,
    );
    if (op === "sync") return reply(200, { ...data, version: record.version });
    if (guest) {
      const link = data.links.find((x) => x.token === token);
      if (!link || !data.state) return reply(404);
      const view = project(data.state, link);
      if (op === "read")
        return reply(200, { data: view, version: record.version });
      const row = view.sections
        .flatMap((s) => s.rows)
        .find((r) => r.key === key);
      if (
        !link.edit ||
        !row ||
        typeof field !== "string" ||
        !row.allow.includes(field)
      )
        return reply(403);
      if (typeof value !== "string" || !value.trim() || value.length > 3000)
        return reply(400);
      if (
        ["quantity", "stock"].includes(field) &&
        (!/^\d{1,9}(\.\d{1,3})?$/.test(value) ||
          (field === "quantity" && +value === 0))
      )
        return reply(400);
      if (version !== record.version) return reply(409);
      patch(data.state, link, key, field, value.trim());
    } else {
      if (version !== record.version) return reply(409);
      if (op === "write") {
        const state: State = body.state;
        if (!state || !names.every((k) => Array.isArray(state[k])))
          return reply(400);
        validateTree(state);
        validateTree({ ...state, inventory_folders: state.checklist_folders });
        data.state = state;
      } else if (op === "revoke" || op === "create" || op === "update") {
        if (!valid(token) || !data.state) return reply(400);
        const prior = data.links.find((x) => x.token === token);
        if ((op === "create") === !!prior) return reply(409);
        data.links = data.links.filter((x) => x.token !== token);
        if (op !== "revoke") {
          const { name, edit, children, pages, folders } = body.link;
          if (
            !name?.trim() ||
            typeof edit !== "boolean" ||
            typeof children !== "boolean" ||
            !Array.isArray(pages) ||
            !pages.length ||
            !pages.every((p) => Number.isInteger(p) && p >= 0 && p <= 9) ||
            !folders ||
            !Object.entries(folders).every(
              ([k, v]) =>
                ["1", "5"].includes(k) &&
                Array.isArray(v) &&
                v.length &&
                v.every((x) => typeof x === "string"),
            )
          )
            return reply(400);
          const link = {
            token,
            name,
            edit,
            children,
            pages,
            folders,
            admin: "",
          };
          project(data.state, link);
          data.links.push(link);
        }
      } else return reply(400);
    }
    const serialized = JSON.stringify(data);
    if (new TextEncoder().encode(serialized).length > 12000000)
      return reply(413);
    const updated = await storage(workspace, record.version, serialized);
    if (!updated) return reply(409);
    return reply(
      200,
      guest
        ? { version: updated.version }
        : { version: updated.version, links: data.links },
    );
  } catch {
    return reply(400);
  }
}
if (typeof Deno !== "undefined") {
  const api = Deno.env.get("SUPABASE_URL") + "/rest/v1/yeshiva_ops_v1";
  const secret =
    JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) throw Error("Missing Supabase credentials");
  Deno.serve((req: Request) =>
    handle(req, async (workspace, version, payload, head) => {
      const writing = version !== undefined;
      const endpoint =
        api +
        "?workspace=eq." +
        workspace +
        (writing
          ? "&version=eq." + version + "&select=version"
          : head
            ? "&select=owner_hash,version"
            : "&select=owner_hash,version,payload");
      const res = await fetch(endpoint, {
        method: writing ? "PATCH" : "GET",
        headers: {
          apikey: secret,
          ...(secret.startsWith("sb_secret_")
            ? {}
            : { Authorization: "Bearer " + secret }),
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: writing
          ? JSON.stringify({
              version: version + 1,
              payload,
              updated_at: new Date().toISOString(),
            })
          : undefined,
      });
      if (!res.ok) throw Error();
      return (await res.json())[0];
    }),
  );
}
