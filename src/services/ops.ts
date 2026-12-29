import { id, now, change, check } from "../db/localDb";
import type { Tables, State, SupplierScorecard } from "../types/database";
export const base = () => ({ id: id(), created_at: now() });
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function amount(n: number, positive = false) {
  check(
    Number.isFinite(n) &&
      n >= 0 &&
      n <= 999999999 &&
      (!positive || n > 0) &&
      Number(n.toFixed(3)) === n,
    "יש להזין כמות תקינה עד שלוש ספרות אחרי הנקודה",
  );
  return n;
}
const round = (n: number) => amount(+n.toFixed(3));
export function summary(s: State) {
  const open = s.tickets.filter((t) => t.status !== "done"),
    pending = s.orders.filter((o) =>
      ["ordered", "partially_received"].includes(o.status),
    );
  return {
    open,
    urgent: open.filter((t) => t.priority === "urgent"),
    low: s.products.filter((p) => p.current_qty < p.min_qty),
    pending,
    late: pending.filter((o) => o.expected_date && o.expected_date < day()),
    today: pending.filter((o) => o.expected_date === day()),
  };
}
export function scores(s: State): SupplierScorecard[] {
  return s.suppliers.map((p) => {
    const a = s.receiving_reviews.filter((r) => r.supplier_id === p.id),
      n = a.length;
    const pct = (v: number) => (n ? Math.round((1000 * v) / n) / 10 : 0);
    return {
      supplier_id: p.id,
      supplier_name: p.name,
      total_reviews: n,
      avg_quality_rating: n
        ? +(a.reduce((x, r) => x + r.quality_rating, 0) / n).toFixed(2)
        : null,
      completeness_pct: pct(a.filter((r) => r.is_complete).length),
      on_time_pct: pct(a.filter((r) => r.on_time_status === "on_time").length),
    };
  });
}
export function movement(
  s: State,
  uid: string,
  delta: number,
  reason: string,
  type: Tables["inventory_movements"]["movement_type"],
  order: string | null = null,
) {
  const p = s.products.find((x) => x.id === uid);
  check(p && p.current_qty + delta >= -1e-9, "אין מספיק מלאי");
  p.current_qty = round(p.current_qty + delta);
  p.updated_at = now();
  s.inventory_movements.push({
    ...base(),
    product_id: uid,
    qty_delta: delta,
    movement_type: type,
    reason,
    actor: "user",
    related_order_id: order,
    reverted_by_id: null,
  });
}
export function adjust(
  uid: string,
  n: number,
  mode: "plus" | "minus" | "waste",
  reason: string,
) {
  return change(
    "products",
    uid,
    mode === "waste" ? "פחת" : "עדכון מלאי",
    (s) => {
      amount(n, true);
      check(mode !== "waste" || reason.trim(), "נדרשת סיבה");
      movement(
        s,
        uid,
        mode === "plus" ? n : -n,
        reason,
        mode === "waste"
          ? "write_off"
          : mode === "minus"
            ? "used"
            : "correction",
      );
    },
    reason,
  );
}
type Line = Pick<
  Tables["order_items"],
  "product_id" | "free_text_name" | "qty_ordered" | "unit_price"
>;
export function order(
  supplier_id: string,
  expected_date: string | null,
  notes: string,
  lines: Line[],
  draft: boolean,
  invoice_image_url: string | null,
  shopping?: string | Tables["shopping_list"][],
  uid = id(),
) {
  return change(
    "orders",
    uid,
    draft ? "טיוטה" : "הזמנה",
    (s) => {
      check(supplier_id && lines.length, "יש לבחור ספק ופריטים");
      let total = 0;
      for (const l of lines) {
        check(l.product_id || l.free_text_name?.trim(), "חסר שם פריט");
        total += amount(l.qty_ordered, true) * amount(l.unit_price ?? 0);
        s.order_items.push({ ...l, id: id(), order_id: uid, qty_received: 0 });
      }
      s.orders.push({
        ...base(),
        id: uid,
        supplier_id,
        expected_date,
        notes,
        invoice_image_url,
        total_amount: lines.some((l) => l.unit_price === null)
          ? null
          : +total.toFixed(2),
        updated_at: now(),
        received_date: null,
        status: draft ? "draft" : "ordered",
      });
      if (shopping)
        for (const source of typeof shopping === "string"
          ? [shopping]
          : shopping) {
          const i = s.shopping_list.findIndex(
            (x) => x.id === (typeof source === "string" ? source : source.id),
          );
          check(
            i >= 0 &&
              (typeof source === "string" ||
                JSON.stringify(s.shopping_list[i]) === JSON.stringify(source)),
            "רשימת הקניות השתנתה. יש לפתוח את ההזמנה מחדש",
          );
          s.shopping_list.splice(i, 1);
        }
    },
    notes,
  );
}
type Rating = Pick<
  Tables["receiving_reviews"],
  "quality_rating" | "on_time_status" | "is_complete" | "defect_notes"
>;
export function receive(
  uid: string,
  qty: Record<string, number>,
  rating: Rating,
  image: string | null,
  total: number | null,
) {
  return change(
    "orders",
    uid,
    "קליטה ודירוג",
    (s) => {
      const o = s.orders.find((r) => r.id === uid);
      check(
        o && ["ordered", "partially_received"].includes(o.status),
        "הזמנה אינה פתוחה",
      );
      check(
        Number.isInteger(rating.quality_rating) &&
          rating.quality_rating >= 1 &&
          rating.quality_rating <= 5,
        "נדרש דירוג",
      );
      let changed = false,
        full = true;
      for (const l of s.order_items.filter((r) => r.order_id === uid)) {
        const q = amount(qty[l.id] ?? 0);
        l.qty_received = round((l.qty_received ?? 0) + q);
        check(l.qty_received <= l.qty_ordered, "כמות חורגת מהיתרה");
        if (l.qty_received < l.qty_ordered) full = false;
        if (!q) continue;
        changed = true;
        if (l.product_id) {
          movement(s, l.product_id, q, "קליטת סחורה", "received", uid);
          if (l.unit_price !== null)
            s.products.find((x) => x.id === l.product_id)!.last_unit_price =
              l.unit_price;
        }
      }
      check(changed, "יש להזין לפחות כמות אחת שהתקבלה");
      o.status = full ? "received" : "partially_received";
      o.updated_at = now();
      o.received_date = now();
      o.invoice_image_url = image || o.invoice_image_url;
      if (total !== null) o.total_amount = amount(total);
      s.receiving_reviews.push({
        ...base(),
        ...rating,
        is_complete: full && rating.is_complete,
        defect_image_url: null,
        supplier_id: o.supplier_id,
        order_id: uid,
      });
    },
    rating.defect_notes || "",
  );
}
export function product(name: string): Tables["products"] {
  return {
    ...base(),
    name,
    category: "כללי",
    unit: "יחידה",
    current_qty: 0,
    min_qty: 0,
    preferred_supplier_id: null,
    backup_supplier_id: null,
    last_unit_price: null,
    notes: null,
    active: true,
    updated_at: now(),
  };
}
export function shopping(
  name: string,
  qty = "1",
  notes = "",
): Tables["shopping_list"] {
  check(name.trim() && qty.trim());
  amount(Number(qty), true);
  return {
    ...base(),
    item_name: name.trim(),
    qty,
    notes,
    status: "to_buy",
    linked_product_id: null,
  };
}
export function ticket(title: string, location: string): Tables["tickets"] {
  check(title.trim() && location.trim(), "נדרשים כותרת ומיקום");
  return {
    ...base(),
    title,
    location,
    status: "open",
    priority: "normal",
    assigned_supplier_id: null,
    image_url: null,
    description: null,
    updated_at: now(),
  };
}
export function convert(row: Tables["shopping_list"]) {
  return change(
    "shopping_list",
    row.id,
    "המרה לקטלוג",
    (s) => {
      const item = s.shopping_list.find((x) => x.id === row.id);
      check(item && !item.linked_product_id);
      let p = s.products.find((x) => x.name === item.item_name);
      if (!p) {
        p = product(item.item_name);
        p.notes = item.notes;
        s.products.push(p);
      }
      item.linked_product_id = p.id;
    },
    row.item_name,
  );
}
export function start(t: Tables["checklist_templates"]) {
  const uid = id();
  return change(
    "checklist_runs",
    uid,
    "פתיחת רשימה",
    (s) =>
      s.checklist_runs.push({
        id: uid,
        template_id: t.id,
        title: t.title,
        completed_items: t.items.map((label) => ({ label, done: false })),
        status: "in_progress",
        started_at: now(),
        completed_at: null,
      }),
    t.title,
  );
}
export function toggle(uid: string, index: number) {
  return change("checklist_runs", uid, "סימון סעיף", (s) => {
    const run = s.checklist_runs.find((r) => r.id === uid)!;
    const items = run.completed_items!,
      item = items[index];
    item.done = !item.done;
    const done = items.every((i) => i.done);
    run.status = done ? "completed" : "in_progress";
    run.completed_at = done ? now() : null;
  });
}
