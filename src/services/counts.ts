import { change, check, id, now, save } from "../db/localDb";
import { amount, base, movement } from "./ops";
import { tree, type Folder } from "./tree";
import type { Tables } from "../types/database";
export const folder = (
  name: string,
  parent_id: string | null,
  previous?: Folder,
) =>
  save(
    "inventory_folders",
    { ...(previous ?? base()), name: name.trim(), parent_id },
    previous,
  );
export const moveProducts = (
  rows: Tables["products"][],
  target: string | null,
) =>
  change(
    "products",
    rows[0].id,
    "העברה לתיקייה",
    (s) => {
      for (const row of rows) {
        const p = s.products.find((x) => x.id === row.id);
        check(
          p && p.folder_id === row.folder_id,
          "שיוך המוצר השתנה. יש לרענן את הבחירה",
        );
        p.folder_id = target;
        p.updated_at = now();
      }
    },
    rows.map((p) => p.name).join(", "),
  );
export async function begin(root: string | null) {
  const count = base();
  await change("stock_counts", count.id, "פתיחת ספירה", (s) => {
    const t = tree(s),
      rows = t.scope(root);
    check(rows.length, "אין מוצרים לספירה");
    s.stock_counts.push({
      ...count,
      title: t.path(root),
      status: "open",
      completed_at: null,
    });
    for (const p of rows)
      s.stock_lines.push({
        id: id(),
        count_id: count.id,
        item_id: p.id,
        name: p.name,
        path: t.path(p.folder_id),
        unit: p.unit,
        expected: p.current_qty,
        actual: null,
      });
  });
  return count.id;
}
export function record(line: Tables["stock_lines"], actual: number | null) {
  return change(
    "stock_lines",
    line.id,
    "ספירת מוצר",
    (s) => {
      const l = s.stock_lines.find((x) => x.id === line.id);
      check(
        l &&
          l.actual === line.actual &&
          s.stock_counts.some(
            (c) => c.id === l.count_id && c.status === "open",
          ),
        "הספירה השתנתה. יש לפתוח אותה שוב",
      );
      l.actual = actual === null ? null : amount(actual);
    },
    line.name,
  );
}
export function finish(
  countId: string,
  status: Exclude<Tables["stock_counts"]["status"], "open">,
  snapshot: Tables["stock_lines"][],
) {
  return change(
    "stock_counts",
    countId,
    status === "applied"
      ? "התאמת מלאי"
      : status === "recorded"
        ? "סיום ספירה"
        : "ביטול ספירה",
    (s) => {
      const count = s.stock_counts.find((c) => c.id === countId);
      check(count?.status === "open", "הספירה כבר נסגרה");
      const lines = s.stock_lines.filter((l) => l.count_id === countId);
      check(
        lines.length === snapshot.length &&
          lines.every((l) =>
            snapshot.some((x) => x.id === l.id && x.actual === l.actual),
          ),
        "הספירה השתנתה. יש לבדוק שוב את הכמויות",
      );
      if (status !== "cancelled")
        for (const line of lines) {
          check(line.actual !== null, "נותרו מוצרים שטרם נספרו");
          if (status === "applied") {
            const p = s.products.find((x) => x.id === line.item_id);
            check(
              p && p.current_qty === line.expected && p.unit === line.unit,
              "המלאי השתנה מאז פתיחת הספירה עבור " +
                line.name +
                ". אפשר לשמור דוח בלבד ולפתוח ספירה חדשה",
            );
            const diff = +(line.actual - line.expected).toFixed(3);
            if (diff)
              movement(
                s,
                p.id,
                diff,
                "ספירת מלאי • " + count.title,
                "correction",
              );
          }
        }
      count.status = status;
      count.completed_at = now();
    },
  );
}
export function correct(
  line: Tables["stock_lines"],
  status: Tables["stock_counts"]["status"],
  value: number,
) {
  return change(
    "stock_lines",
    line.id,
    "תיקון ספירה",
    (s) => {
      const l = s.stock_lines.find((x) => x.id === line.id),
        c = s.stock_counts.find((x) => x.id === line.count_id);
      check(
        l &&
          c &&
          c.status === status &&
          (status === "recorded" || status === "applied") &&
          l.actual !== null &&
          l.actual === line.actual,
        "הספירה השתנתה. יש לפתוח מחדש",
      );
      const actual = amount(value);
      if (actual === l.actual) return;
      if (status === "applied") {
        const p = s.products.find((x) => x.id === l.item_id);
        check(p && p.unit === l.unit, "המוצר או יחידת המידה השתנו");
        const later = new Set(
          s.stock_counts
            .filter(
              (x) =>
                x.status === "applied" &&
                x.id !== c.id &&
                x.completed_at! >= c.completed_at!,
            )
            .map((x) => x.id),
        );
        check(
          !s.stock_lines.some(
            (x) => x.item_id === l.item_id && later.has(x.count_id),
          ),
          "כבר בוצעה ספירה מאוחרת יותר למוצר. יש לערוך את הספירה האחרונה",
        );
        movement(
          s,
          p.id,
          +(actual - l.actual).toFixed(3),
          "תיקון ספירה • " + c.title,
          "correction",
        );
      }
      l.actual = actual;
      c.revision = id();
    },
    line.name,
  );
}
