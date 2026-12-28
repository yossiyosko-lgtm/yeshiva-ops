import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(
  "create role anon; create role authenticated; create schema auth; create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$; grant usage on schema auth to authenticated;",
);
for (const name of ["schema", "sync", "inventory", "notes"])
  await db.exec(fs.readFileSync("supabase/" + name + ".sql", "utf8"));
await db.exec(
  "insert into suppliers(name,type) values('A','product_supplier')",
);
assert.equal(
  (await db.query("select * from supplier_scorecard")).rows[0]
    .avg_quality_rating,
  null,
);
await db.exec(
  "set role authenticated; set test.uid='11111111-1111-4111-8111-111111111111'; insert into ops_snapshots(revision,payload) values(gen_random_uuid(),'{}')",
);
assert.equal((await db.query("select * from ops_snapshots")).rows.length, 1);
await db.exec("set test.uid='22222222-2222-4222-8222-222222222222'");
assert.equal((await db.query("select * from ops_snapshots")).rows.length, 0);
await assert.rejects(db.query("select * from products"));
console.log("PostgreSQL schema, scorecard and snapshot RLS passed");
await db.close();
