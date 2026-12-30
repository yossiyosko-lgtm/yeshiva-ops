import { validateTree } from "../services/tree";
import Dexie from "dexie";
import { names, type Tables, type State, type Actor } from "../types/database";
export const demo =
  typeof window === "undefined" ||
  window.localStorage.getItem("ops-workspace") !== "live";
export const db = new Dexie(demo ? "YeshivaOps" : "YeshivaOpsLive");
db.version(1).stores(
  Object.fromEntries(names.slice(0, 11).map((n) => [n, "id"])),
);
db.version(2).stores({
  inventory_folders: "id,parent_id",
  stock_counts: "id,created_at",
  stock_lines: "id,count_id",
  products: "id,folder_id",
});
db.version(3).stores({ notes: "id,updated_at" });
db.version(4).stores({ checklist_folders: "id,parent_id" });
db.version(5).stores({ cloud_meta: "id" });
export const changes = new EventTarget();
export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const read = () =>
  db.transaction("r", db.tables, async () => {
    const s = Object.fromEntries(
      await Promise.all(
        names.map(async (n) => [n, await db.table(n).toArray()]),
      ),
    ) as State;
    s.audit_logs.sort((a, b) => b.created_at!.localeCompare(a.created_at!));
    return s;
  });
type Key = Exclude<keyof Tables, "audit_logs">;
type Entry = { key: Key; id: string; value: Tables[Key] | null };
export function check(ok: unknown, message = "נתונים לא תקינים"): asserts ok {
  if (!ok) throw Error(message);
}
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function change(
  key: Key,
  entity: string,
  action: string,
  mutate: (s: State) => void,
  reason = "",
  actor: Actor = "user",
) {
  return db.transaction("rw", db.tables, async () => {
    const before = await read(),
      s = {
        ...structuredClone({ ...before, audit_logs: [] }),
        audit_logs: before.audit_logs,
      };
    mutate(s);
    validateTree(s);
    validateTree({ ...s, inventory_folders: s.checklist_folders });
    const old: Entry[] = [],
      next: Entry[] = [];
    for (const k of names) {
      if (k === "audit_logs") continue;
      const a = new Map<string, Tables[Key]>(
          before[k].map((x) => [x.id, x] as const),
        ),
        b = new Map<string, Tables[Key]>(s[k].map((x) => [x.id, x] as const));
      for (const uid of new Set([...a.keys(), ...b.keys()])) {
        const v = b.get(uid) ?? null,
          w = a.get(uid) ?? null;
        if (equal(v, w)) continue;
        if (k === "stock_lines" && w && "count_id" in w)
          check(
            before.stock_counts.some(
              (c) =>
                c.id === w.count_id &&
                (c.status === "open" ||
                  (key === "stock_lines" &&
                    uid === entity &&
                    s.stock_counts.some(
                      (next) =>
                        next.id === c.id &&
                        next.status === c.status &&
                        next.revision !== c.revision,
                    ))),
            ),
            "יש לבטל תחילה את סיום הספירה",
          );
        old.push({ key: k, id: uid, value: w });
        next.push({ key: k, id: uid, value: v });
        if (v) await db.table(k).put(v);
        else await db.table(k).delete(uid);
      }
    }
    if (!old.length) return;
    validateRefs(s);
    const stamp = new Date(
      Math.max(
        Date.now(),
        Date.parse(before.audit_logs[0]?.created_at || "1970-01-01") + 1,
      ),
    ).toISOString();
    const log = {
      id: id(),
      entity_type: key,
      entity_id: entity,
      action,
      old_data: old,
      new_data: next,
      reason,
      actor,
      created_at: stamp,
    } satisfies Tables["audit_logs"];
    await db.table("audit_logs").add(log);
    if (action !== "אתחול")
      Dexie.currentTransaction!.on("complete", () => {
        changes.dispatchEvent(new CustomEvent("saved", { detail: log }));
      });
  });
}
export function undo(log: Tables["audit_logs"]) {
  return change(
    log.entity_type as Key,
    log.entity_id,
    "שחזור",
    (s) => {
      check(
        log.action !== "אתחול" &&
          !s.audit_logs.some(
            (x) => x.action === "שחזור" && x.reason === log.id,
          ),
        "הפעולה כבר בוטלה או מוגנת",
      );
      for (const x of log.new_data as Entry[])
        check(
          equal(s[x.key].find((r) => r.id === x.id) ?? null, x.value),
          "הרשומה השתנתה מאז. יש לבטל קודם את הפעולה המאוחרת",
        );
      for (const x of log.old_data as Entry[]) {
        const list: Tables[Key][] = s[x.key],
          i = list.findIndex((r) => r.id === x.id);
        if (i >= 0) list.splice(i, 1);
        if (x.value) list.push(x.value);
      }
    },
    log.id,
  );
}
export function save<K extends Key>(
  key: K,
  row: Tables[K],
  previous?: Tables[K],
  actor: Actor = "user",
) {
  return change(
    key,
    row.id,
    previous ? "עריכה" : "יצירה",
    (s) => {
      const list: Tables[K][] = s[key],
        i = list.findIndex((r) => r.id === row.id);
      check(equal(list[i], previous), "הרשומה השתנתה. נא לפתוח מחדש");
      if (i >= 0) list[i] = row;
      else list.push(row);
    },
    "name" in row
      ? row.name
      : "title" in row
        ? row.title
        : "item_name" in row
          ? row.item_name
          : "",
    actor,
  );
}
export function remove(key: Key, row: Tables[Key]) {
  return change(
    key,
    row.id,
    "מחיקה",
    (s) => {
      const i = s[key].findIndex((x) => equal(x, row));
      check(i >= 0, "הרשומה השתנתה");
      s[key].splice(i, 1);
    },
    "name" in row
      ? row.name
      : "title" in row
        ? row.title
        : "item_name" in row
          ? row.item_name
          : "",
  );
}

export function validateRefs(s: State) {
  const refs: Record<string, Key> = {
    supplier_id: "suppliers",
    preferred_supplier_id: "suppliers",
    backup_supplier_id: "suppliers",
    assigned_supplier_id: "suppliers",
    folder_id: "inventory_folders",
    checklist_folder_id: "checklist_folders",
    count_id: "stock_counts",
    product_id: "products",
    linked_product_id: "products",
    order_id: "orders",
    related_order_id: "orders",
    template_id: "checklist_templates",
    reverted_by_id: "inventory_movements",
  };
  for (const k of names)
    for (const row of s[k])
      for (const [field, val] of Object.entries(row))
        if (val && refs[field])
          check(
            s[refs[field]].some((x) => x.id === val),
            "קיימת רשומה תלויה. יש לבטל אותה תחילה",
          );
}
