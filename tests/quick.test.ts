import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { sizes, calculate, suggest } from "../src/services/quick";
test("cartons and notes", () => {
  assert.deepEqual(sizes("6,12, 24 6"), [6, 12, 24]);
  for (const bad of ["-1", "0", "3.5", "x"]) assert.throws(() => sizes(bad));
  assert.equal(
    calculate(
      [
        { size: 12, qty: 2 },
        { size: 6, qty: 1 },
      ],
      3,
    ),
    33,
  );
  assert.throws(() => calculate([{ size: 12, qty: -1 }], 0));
  assert.equal(suggest("נזילה במטבח", []).where, "מטבח");
  assert.equal(suggest("לקנות 6 סבונים", []).qty, "6");
});
test("product note with carton", () => {
  const s = suggest("מוצר חדש סוכר 24 יחידות בקרטון", []);
  assert.equal(s.name, "סוכר");
  assert.equal(s.pack, "24");
});
