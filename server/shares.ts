import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Snapshot, Patch } from "../src/services/shares";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
let db: DatabaseSync;
function database() {
  if (!db) {
    const dir = resolve(
      process.env.OPS_SHARE_DIR || "../../work/private-shares",
    );
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    db = new DatabaseSync(resolve(dir, "links.sqlite"));
    db.exec(
      "CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, owner TEXT, version INTEGER, data TEXT, changes TEXT); CREATE TABLE IF NOT EXISTS history (id TEXT, action TEXT, stamp TEXT DEFAULT CURRENT_TIMESTAMP)",
    );
  }
  return db;
}
export async function shares(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  function reply(status: number, value: unknown = null) {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  }
  if (
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json"
  )
    return reply(405);
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2000000) return reply(413);
    }
    const { token, admin, op, data, version, key, field, value } =
      JSON.parse(body);
    const valid = (s: unknown) =>
      typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
    if (!valid(token)) return reply(404);
    if (
      op === "create" &&
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress || "",
      )
    )
      return reply(403);
    const id = hash(token),
      sql = database();
    const link = sql.prepare("SELECT * FROM links WHERE id=?").get(id);
    const owner = valid(admin) && hash(admin);
    const log = () =>
      sql.prepare("INSERT INTO history(id,action) VALUES (?,?)").run(id, op);
    if (op === "create" && owner && !link && data?.sections?.length) {
      sql
        .prepare("INSERT INTO links VALUES(?,?,1,?,'[]')")
        .run(id, owner, JSON.stringify(data));
      log();
      return reply(200, { version: 1 });
    }
    if (!link || !link.data) return reply(404);
    const view: Snapshot = JSON.parse(String(link.data));
    const changes: Patch[] = JSON.parse(String(link.changes));
    if (op === "read") return reply(200, { data: view, version: link.version });
    if (op === "edit") {
      const target = view.sections
        .flatMap((s) => s.rows)
        .find((r) => r.key === key);
      if (
        !view.edit ||
        !target ||
        !target.allow.includes(field) ||
        typeof value !== "string" ||
        !value.trim() ||
        value.length > 3000
      )
        return reply(403);
      if (link.version !== version) return reply(409);
      if (
        field === "quantity" &&
        (!/^\d{1,9}(\.\d{1,3})?$/.test(value) || Number(value) <= 0)
      )
        return reply(400);
      if (field === "stock" && !/^\d{1,9}(\.\d{1,3})?$/.test(value))
        return reply(400);
      if (field === "steps" && !value.trim()) return reply(400);
      const prior = changes.find((p) => p.key === key && p.field === field);
      if (prior) prior.value = value;
      else changes.push({ key, field, old: target.fields[field], value });
      target.fields[field] = value;
      sql
        .prepare(
          "UPDATE links SET version=version+1,data=?,changes=? WHERE id=?",
        )
        .run(JSON.stringify(view), JSON.stringify(changes), id);
      log();
      return reply(200, { version: version + 1 });
    }
    if (!owner || link.owner !== owner) return reply(403);
    if (op === "revoke") {
      sql
        .prepare(
          "UPDATE links SET data=NULL,changes='[]',version=version+1 WHERE id=?",
        )
        .run(id);
      log();
      return reply(200, {});
    }
    if (op === "pull") return reply(200, { version: link.version, changes });
    if (op === "publish" && data?.sections?.length) {
      if (version !== link.version) return reply(409);
      sql
        .prepare(
          "UPDATE links SET version=version+1,data=?,changes='[]' WHERE id=?",
        )
        .run(JSON.stringify(data), id);
      log();
      return reply(200, { version: version + 1 });
    }
    return reply(400);
  } catch {
    return reply(400);
  }
}
