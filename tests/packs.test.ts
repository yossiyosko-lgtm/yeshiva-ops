import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  makePack,
  converted,
  definitions,
  code,
} from "../src/services/packaging";
test("packages convert to inventory units without treating weight as a count", () => {
  const flour = makePack(12, "500", "גרם", "ק״ג");
  assert.deepEqual(converted(flour, "2", "1", 'ק"ג'), {
    count: 25,
    total: 12.5,
    physical: "12500 גרם",
  });
  assert.equal(converted(flour, "2", "1", "חבילה").total, 25);
  assert.equal(
    converted(makePack(6, "750", "מ״ל", "ליטר"), "1", "2", "ליטר").total,
    6,
  );
  assert.equal(
    converted(makePack(4, "1,5", "ליטר", 'מ"ל'), "1", "1", 'מ"ל').total,
    7500,
  );
  assert.equal(converted(6, "2", "3", "יחידה").total, 15);
  assert.throws(() => makePack(4, "2", "גרם", "ליטר"));
  assert.throws(() => makePack(4, "0", "גרם", "ק״ג"));
  assert.throws(() => converted(flour, "1.5", "0", "ק״ג"));
  assert.throws(() => converted(flour, "1", "-1", "ק״ג"));
});
test("same carton count, different package content", () => {
  const data = new FormData();
  for (const w of ["500", "250"]) {
    data.append("cartons", "12");
    data.append("packContent", w);
    data.append("packUnit", "גרם");
  }
  const options = definitions(data, "ק״ג");
  assert.equal(options.length, 2);
  assert.notEqual(code(options[0]), code(options[1]));
});
