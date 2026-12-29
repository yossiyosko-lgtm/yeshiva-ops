import test from "node:test";
import assert from "node:assert/strict";
import { project, makeLink } from "../src/services/shares";
import { names, type State } from "../src/types/database";
import { product, base } from "../src/services/ops";
test("sharing isolates folder trees, subfolder choices, siblings and private fields", () => {
  const s = Object.fromEntries(names.map((n) => [n, []])) as unknown as State;
  const kitchen = { ...base(), name: "מטבח", parent_id: null };
  const bread = { ...base(), name: "מאפים", parent_id: kitchen.id };
  const closed = { ...base(), name: "פנימי", parent_id: null };
  s.inventory_folders.push(kitchen, bread, closed);
  for (const f of s.inventory_folders)
    s.products.push({
      ...product(f.name),
      folder_id: f.id,
      notes: "פרטי",
      last_unit_price: 99,
    });
  s.checklist_folders.push({ ...closed });
  s.checklist_templates.push({
    ...base(),
    title: "שיחה",
    items: ["שאלה"],
    phase: "custom",
    checklist_folder_id: closed.id,
  });
  const l = {
    ...makeLink(),
    pages: [1, 5],
    folders: { 1: [kitchen.id], 5: [closed.id] },
  };
  const result = project(s, l);
  assert.equal(result.sections[0].rows.length, 2);
  assert.equal(result.sections[1].rows.length, 1);
  assert.ok(!JSON.stringify(result).includes("פרטי"));
  assert.ok(
    result.sections[0].rows.every(
      (r) => r.allow.length === 0 && r.title !== "פנימי",
    ),
  );
  assert.equal(
    project(s, { ...l, children: false }).sections[0].rows.length,
    1,
  );
  assert.equal(
    project(s, { ...l, folders: { 1: [] } }).sections[0].rows.length,
    0,
  );
  assert.equal(
    project(s, { ...l, folders: { 1: [bread.id, closed.id] } }).sections[0].rows
      .length,
    2,
  );
  assert.deepEqual(project(s, { ...l, edit: true }).sections[0].rows[0].allow, [
    "stock",
    "category",
  ]);
});
