import test from "node:test";
import assert from "node:assert/strict";
import { report } from "../src/services/report";
import { product, base } from "../src/services/ops";
import { names, type State, type Tables } from "../src/types/database";
test("local date range, prior usage, zero crossings, later deliveries and waste", () => {
  const s = Object.fromEntries(names.map((n) => [n, []])) as unknown as State;
  const p = { ...product("אורז"), current_qty: 6, min_qty: 8 };
  s.products.push(p);
  function add(
    day: number,
    qty_delta: number,
    movement_type: Tables["inventory_movements"]["movement_type"],
  ) {
    s.inventory_movements.push({
      ...base(),
      created_at: new Date(2026, 1, day, 23, 59).toISOString(),
      product_id: p.id,
      qty_delta,
      movement_type,
      actor: "user",
      reason: null,
      related_order_id: null,
      reverted_by_id: null,
    });
  }
  add(1, -1, "used");
  add(2, -4, "used");
  add(3, 5, "received");
  add(4, -2, "write_off");
  add(5, 3, "received");
  const [r] = report(s, "2026-02-02", "2026-02-04");
  assert.deepEqual(
    [
      r.opening,
      r.used,
      r.previous,
      r.received,
      r.waste,
      r.closing,
      r.zeros,
      r.need,
      r.cover,
    ],
    [4, 4, 1, 5, 2, 3, 1, 2, 4],
  );
});
