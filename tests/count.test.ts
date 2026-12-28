import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { read, change, remove, undo, db, id } from "../src/db/localDb";
import { product, adjust } from "../src/services/ops";
import {
  folder,
  moveProducts,
  begin,
  record,
  finish,
  correct,
} from "../src/services/counts";
import { tree } from "../src/services/tree";
test("deep folders and periodic counts", async () => {
  let parent: string | null = null;
  const ids: string[] = [];
  for (let i = 0; i < 9; i++) {
    await folder("level " + i, parent);
    const f = (await read()).inventory_folders.find(
      (x) => x.name === "level " + i,
    )!;
    parent = f.id;
    ids.push(f.id);
  }
  const root = (await read()).inventory_folders.find((f) => f.id === ids[0])!;
  await assert.rejects(folder("level 0", null));
  await assert.rejects(folder("cycle", parent, root));
  await assert.rejects(remove("inventory_folders", root));
  await change("products", id(), "test", (s) => {
    for (let i = 0; i < 72; i++)
      s.products.push({
        ...product("item " + i),
        folder_id: ids[i % 9],
        current_qty: 10,
      });
  });
  const s = await read();
  assert.equal(tree(s).scope(ids[1]).length, 64);
  const uid = await begin(ids[1]);
  const lines = (await read()).stock_lines;
  assert.equal(lines.length, 64);
  assert.equal(new Set(lines.map((l) => l.item_id)).size, 64);
  await moveProducts(s.products, null);
  assert.equal(tree(await read()).scope(root.id).length, 0);
  await assert.rejects(record(lines[0], -1));
  await assert.rejects(finish(uid, "applied", lines));
  for (const [i, l] of lines.entries())
    await record(l, i === 0 ? 0 : i === 1 ? 10.25 : 10);
  const filled = (await read()).stock_lines;
  await adjust(lines[1].item_id, 1, "plus", "delivery");
  await assert.rejects(finish(uid, "applied", filled));
  assert.equal((await read()).inventory_movements.length, 1);
  await undo((await read()).audit_logs[0]);
  await finish(uid, "applied", filled);
  const after = await read();
  await assert.rejects(
    undo(after.audit_logs.find((l) => l.entity_type === "stock_lines")!),
  );
  assert.equal(after.inventory_movements.length, 2);
  assert.equal(
    after.products.find((p) => p.id === lines[0].item_id)?.current_qty,
    0,
  );
  await adjust(filled[0].item_id, 5, "plus", "delivery");
  await correct(filled[0], "applied", 3);
  assert.equal(
    (await read()).products.find((p) => p.id === filled[0].item_id)
      ?.current_qty,
    8,
  );
  await assert.rejects(correct(filled[0], "applied", 7));
  await undo((await read()).audit_logs[0]);
  await undo(
    (await read()).audit_logs.find(
      (x) => x.reason === "delivery" && x.action === "עדכון מלאי",
    )!,
  );
  await undo(after.audit_logs[0]);
  assert.equal((await read()).inventory_movements.length, 0);
  await finish(uid, "recorded", filled);
  assert.ok((await read()).products.every((p) => p.current_qty === 10));
  await correct(filled[0], "recorded", 7);
  assert.ok((await read()).products.every((p) => p.current_qty === 10));
  db.close();
});
