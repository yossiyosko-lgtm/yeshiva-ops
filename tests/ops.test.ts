import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { read, undo, remove, db } from "../src/db/localDb";
import { seed } from "../src/db/seed";
import {
  adjust,
  receive,
  summary,
  scores,
  order,
  convert,
  start,
  toggle,
  shopping,
} from "../src/services/ops";
import { agentApi } from "../src/services/agentApi";
test("atomic operations and undo", async (t) => {
  await seed();
  await seed();
  const s = await read(),
    p = s.products[0];
  assert.equal(s.products.length, 6);
  await t.test("reject invalid quantities and dependencies", async () => {
    for (const q of [-1, 0, NaN, Infinity, 9999])
      await assert.rejects(adjust(p.id, q, "waste", "אחר"));
    assert.throws(() => shopping("x", "-4"));
    await assert.rejects(
      remove(
        "suppliers",
        s.suppliers.find((x) => x.type === "product_supplier")!,
      ),
    );
    assert.equal((await read()).audit_logs.length, 1);
  });
  await t.test("concurrent writes and conflict-safe undo", async () => {
    await Promise.all([
      adjust(p.id, 1, "waste", "אחר"),
      adjust(p.id, 1, "plus", ""),
    ]);
    const a = await read();
    assert.equal(a.inventory_movements.length, 2);
    await assert.rejects(undo(a.audit_logs[1]));
    await undo(a.audit_logs[0]);
    await undo(a.audit_logs[1]);
    assert.deepEqual((await read()).products, s.products);
  });
  await t.test("partial delivery, full, undo, review", async () => {
    const o = summary(s).pending[0],
      l = s.order_items.find((x) => x.order_id === o.id)!;
    const r = (q: number) =>
      receive(
        o.id,
        { [l.id]: q },
        {
          quality_rating: 4,
          is_complete: true,
          on_time_status: "on_time",
          defect_notes: "",
        },
        null,
        null,
      );
    await assert.rejects(r(0));
    await r(2);
    const a = await read();
    assert.equal(
      a.orders.find((x) => x.id === o.id)?.status,
      "partially_received",
    );
    assert.equal(
      a.products.find((x) => x.id === l.product_id)!.current_qty,
      s.products.find((x) => x.id === l.product_id)!.current_qty + 2,
    );
    await assert.rejects(r(9));
    await r(8);
    await assert.rejects(r(1));
    const b = await read();
    assert.equal(b.receiving_reviews.length, s.receiving_reviews.length + 2);
    await undo(b.audit_logs[0]);
    await undo(a.audit_logs[0]);
    const c = await read();
    for (const k of [
      "orders",
      "order_items",
      "receiving_reviews",
      "products",
      "inventory_movements",
    ] as const)
      assert.deepEqual(c[k], s[k]);
    assert.equal(
      scores(c).find((x) => !x.total_reviews)?.avg_quality_rating,
      null,
    );
  });
  await t.test("conversion, free order and checks", async () => {
    const b = s.shopping_list[0];
    await convert(b);
    await order(
      s.suppliers[0].id,
      null,
      "",
      [
        {
          product_id: null,
          free_text_name: "x",
          unit_price: 0,
          qty_ordered: 2,
        },
      ],
      false,
      null,
      b.id,
    );
    assert.equal((await read()).shopping_list.length, 1);
    await start(s.checklist_templates[0]);
    const run = (await read()).checklist_runs[0];
    for (const i of run.completed_items!.keys()) await toggle(run.id, i);
    assert.equal((await read()).checklist_runs[0].status, "completed");
  });
  await t.test("agent actor", async () => {
    await agentApi("gpt_agent").addShoppingItem("abc");
    await agentApi("claude_agent").createTicket("test", "here");
    assert.deepEqual(
      (await read()).audit_logs.slice(0, 2).map((l) => l.actor),
      ["claude_agent", "gpt_agent"],
    );
  });
  db.close();
});
