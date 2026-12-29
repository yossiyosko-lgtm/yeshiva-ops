import type { State, Tables } from "../types/database";
import { change, check, now } from "../db/localDb";
type Update =
  | { key: "shopping_list"; status: Tables["shopping_list"]["status"] }
  | { key: "tickets"; status: Tables["tickets"]["status"] }
  | { key: "orders"; status: "ordered" }
  | { key: "notes"; pinned: boolean };
export function batch(s: State, ids: string[], op: Update) {
  return change(
    op.key,
    ids[0],
    "עדכון קבוצתי",
    (state) => {
      const before = new Map(s[op.key].map((r) => [r.id, r] as const));
      const rows = state[op.key].filter((r) => ids.includes(r.id));
      check(
        rows.length && rows.length === ids.length,
        "אחד הפריטים כבר אינו זמין",
      );
      for (const r of rows) {
        check(
          JSON.stringify(r) === JSON.stringify(before.get(r.id)),
          "פריט השתנה. יש לבחור מחדש",
        );
        if (op.key === "orders")
          check("status" in r && r.status === "draft", "יש לבחור טיוטות בלבד");
        if (op.key === "notes" && "pinned" in r) r.pinned = op.pinned;
        else if ("status" in op && "status" in r) r.status = op.status;
        if ("updated_at" in r) r.updated_at = now();
      }
    },
    ids.length + " פריטים",
  );
}
