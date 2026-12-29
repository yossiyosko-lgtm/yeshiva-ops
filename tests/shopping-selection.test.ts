import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { read, save, undo } from "../src/db/localDb";
import { seed } from "../src/db/seed";
import { shopping, order } from "../src/services/ops";
import { batch } from "../src/services/batch";
test("combined order rejects stale sources and undoes both shopping rows atomically", async () => {
  await seed();
  const before = await read();
  const a = shopping("A", "3"),
    b = shopping("B", "4");
  b.linked_product_id = before.products[0].id;
  await save("shopping_list", a);
  await save("shopping_list", b);
  const state = await read();
  const submit = () =>
    order(
      before.suppliers[0].id,
      null,
      "",
      [a, b].map((x) => ({
        product_id: x.linked_product_id,
        free_text_name: x.linked_product_id ? null : x.item_name,
        qty_ordered: Number(x.qty),
        unit_price: null,
      })),
      false,
      null,
      [a, b],
    );
  await batch(state, [a.id, b.id], { key: "shopping_list", status: "in_cart" });
  await assert.rejects(submit());
  assert.equal((await read()).orders.length, before.orders.length);
  await undo((await read()).audit_logs[0]);
  await submit();
  const after = await read();
  assert.equal(after.orders.length, before.orders.length + 1);
  assert.equal(after.order_items.length, before.order_items.length + 2);
  assert.equal(after.shopping_list.length, before.shopping_list.length);
  await undo(after.audit_logs[0]);
  const restored = await read();
  assert.deepEqual(restored.shopping_list, state.shopping_list);
  assert.deepEqual(restored.orders, before.orders);
  assert.deepEqual(restored.order_items, before.order_items);
});
