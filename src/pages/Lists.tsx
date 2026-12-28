import { useState, type ReactNode } from "react";
import { Pencil, Trash2, Search, Undo2 } from "lucide-react";
import { save, now } from "../db/localDb";
import {
  type Edit,
  kinds,
  priorities,
  stages,
  phases,
  Options,
} from "../components/Editor";
import { summary, scores, convert, start, toggle } from "../services/ops";
import { type Props, adds } from "./App";
import { dateLabel } from "./Home";
const entities: Record<string, string> = {
  products: "מלאי",
  orders: "הזמנות",
  tickets: "תקלות",
  shopping_list: "קניות",
  checklist_templates: "תבניות",
  checklist_runs: "בדיקות",
  suppliers: "ספקים",
};
const orderStatus = {
  draft: "טיוטה",
  ordered: "הוזמן",
  partially_received: "התקבל חלקית",
  received: "התקבל",
  cancelled: "בוטל",
};
const shoppingStatus = { to_buy: "לקנות", in_cart: "בעגלה", bought: "נקנה" };
function Cards({ children }: { children: ReactNode[] }) {
  return children.length ? (
    <div className="cards">{children}</div>
  ) : (
    <div className="empty">אין פריטים להצגה</div>
  );
}
export default function Lists({
  s,
  page,
  initial,
  open,
  run,
}: Props & { page: number; initial: string }) {
  const [query, search] = useState(""),
    [filter, by] = useState(initial),
    [action, what] = useState("");
  const { open: active, urgent, low, today, late, pending } = summary(s);
  const match = (...fields: unknown[]) =>
    fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const supplier = (id: string | null) =>
    s.suppliers.find((x) => x.id === id)?.name || "ללא שיוך";
  const items = (id: string) =>
    s.order_items
      .filter((i) => i.order_id === id)
      .map((i) => ({
        ...i,
        name:
          s.products.find((x) => x.id === i.product_id)?.name ||
          i.free_text_name,
      }));
  const tools = (uid: string, key: Edit["key"]) => (
    <div className="tools">
      <button
        aria-label="עריכה"
        onClick={() => open({ kind: adds[page], uid })}
      >
        <Pencil />
      </button>
      <button
        aria-label="מחיקה"
        onClick={() => open({ kind: "מחיקה", uid, key })}
      >
        <Trash2 />
      </button>
    </div>
  );
  const filters: Record<number, Record<string, string>> = {
    1: { low: "מלאי נמוך" },
    2: { late: "באיחור", today: "להיום", ...orderStatus },
    3: shoppingStatus,
    4: { active: "פתוחות לטיפול", urgent: "דחופות לטיפול", ...stages },
    6: kinds,
    7: entities,
  };
  const sc = scores(s);
  return (
    <>
      <div className="toolbar">
        <label>
          <Search />
          <input
            placeholder="חיפוש…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {filters[page] && (
          <select
            aria-label="סינון"
            value={filter}
            onChange={(e) => by(e.target.value)}
          >
            <option value="">הכול</option>
            <Options map={filters[page]} />
          </select>
        )}
        {page === 7 && (
          <select
            aria-label="סוג פעולה"
            value={action}
            onChange={(e) => what(e.target.value)}
          >
            <option value="">כל הפעולות</option>
            {[...new Set(s.audit_logs.map((x) => x.action))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      {page === 1 && (
        <Cards>
          {s.products
            .filter(
              (p) =>
                match(p.name, p.category, supplier(p.preferred_supplier_id)) &&
                (!filter || low.includes(p)),
            )
            .map((p) => (
              <article key={p.id}>
                <header>
                  <h2>{p.name}</h2>
                  {tools(p.id, "products")}
                </header>
                <small>
                  {p.category} · {supplier(p.preferred_supplier_id)}
                </small>
                <p>
                  <strong>{p.current_qty}</strong> {p.unit} · מינימום{" "}
                  {p.min_qty}{" "}
                  {low.includes(p) && <em className="red">מלאי נמוך</em>}
                </p>
                <small>
                  {p.last_unit_price != null &&
                    "₪" + p.last_unit_price + " ליחידה "}
                  {p.notes}
                </small>
                <div className="actions">
                  {(["עדכון מלאי", "רישום פחת", "הזמנה"] as const).map(
                    (kind) => (
                      <button
                        key={kind}
                        onClick={() => open({ kind, uid: p.id })}
                      >
                        {kind}
                      </button>
                    ),
                  )}
                </div>
              </article>
            ))}
        </Cards>
      )}
      {page === 2 && (
        <Cards>
          {s.orders
            .filter(
              (o) =>
                match(
                  supplier(o.supplier_id),
                  o.notes,
                  ...items(o.id).map((i) => i.name),
                ) &&
                (!filter ||
                  filter === o.status ||
                  (filter === "late" && late.includes(o)) ||
                  (filter === "today" && today.includes(o))),
            )
            .sort(
              (a, b) =>
                Number(pending.includes(b)) - Number(pending.includes(a)) ||
                b.created_at!.localeCompare(a.created_at!),
            )
            .map((o) => (
              <article key={o.id}>
                <header>
                  <h2>{supplier(o.supplier_id)}</h2>
                  <em className={late.includes(o) ? "red" : ""}>
                    {late.includes(o) && "באיחור · "}
                    {orderStatus[o.status]}
                  </em>
                </header>
                <small>
                  אספקה {dateLabel(o.expected_date)} ·{" "}
                  {o.total_amount == null
                    ? "מחיר לא צוין"
                    : "₪" + o.total_amount}{" "}
                  · #{o.id.slice(0, 4)}
                </small>
                {items(o.id).map((i) => (
                  <p key={i.id}>
                    {i.name} · התקבלו {i.qty_received} מתוך {i.qty_ordered}
                  </p>
                ))}
                <small>{o.notes}</small>
                {o.invoice_image_url && (
                  <details>
                    <summary>חשבונית</summary>
                    <img alt="חשבונית" src={o.invoice_image_url} />
                  </details>
                )}
                {s.receiving_reviews
                  .filter((r) => r.order_id === o.id)
                  .map((r) => (
                    <small key={r.id}>
                      ★ {r.quality_rating} ·{" "}
                      {r.is_complete ? "מלא" : "חסר או שגוי"} ·{" "}
                      {r.on_time_status === "on_time" ? "בזמן" : "באיחור"}{" "}
                      {r.defect_notes}
                    </small>
                  ))}
                <div className="actions">
                  {o.status === "draft" && (
                    <button
                      onClick={() =>
                        run(() =>
                          save(
                            "orders",
                            { ...o, status: "ordered", updated_at: now() },
                            o,
                          ),
                        )
                      }
                    >
                      סימון כהוזמן
                    </button>
                  )}
                  {pending.includes(o) && (
                    <button
                      onClick={() => open({ kind: "קליטת סחורה", uid: o.id })}
                    >
                      קליטת סחורה
                    </button>
                  )}
                  {(pending.includes(o) || o.status === "draft") && (
                    <button
                      onClick={() => open({ kind: "ביטול הזמנה", uid: o.id })}
                    >
                      ביטול הזמנה
                    </button>
                  )}
                </div>
              </article>
            ))}
        </Cards>
      )}
      {page === 3 && (
        <Cards>
          {s.shopping_list
            .filter(
              (b) =>
                match(b.item_name, b.notes) && (!filter || filter === b.status),
            )
            .map((b) => (
              <article key={b.id}>
                <header>
                  <h2>
                    {b.item_name} × {b.qty}
                  </h2>
                  {tools(b.id, "shopping_list")}
                </header>
                <small>{b.notes}</small>
                <select
                  aria-label="מצב קנייה"
                  value={b.status}
                  onChange={(e) =>
                    run(() =>
                      save(
                        "shopping_list",
                        {
                          ...b,
                          status: e.target.value as keyof typeof shoppingStatus,
                        },
                        b,
                      ),
                    )
                  }
                >
                  <Options map={shoppingStatus} />
                </select>
                <div className="actions">
                  {b.linked_product_id ? (
                    <em>בקטלוג</em>
                  ) : (
                    <button onClick={() => run(() => convert(b))}>
                      הוספה לקטלוג
                    </button>
                  )}
                  <button onClick={() => open({ kind: "הזמנה", uid: b.id })}>
                    המרה להזמנה
                  </button>
                </div>
              </article>
            ))}
        </Cards>
      )}
      {page === 4 && (
        <Cards>
          {s.tickets
            .filter(
              (t) =>
                match(
                  t.title,
                  t.location,
                  t.description,
                  supplier(t.assigned_supplier_id),
                ) &&
                (!filter ||
                  filter === t.status ||
                  (filter === "active" && active.includes(t)) ||
                  (filter === "urgent" && urgent.includes(t))),
            )
            .sort(
              (a, b) => Number(urgent.includes(b)) - Number(urgent.includes(a)),
            )
            .map((t) => (
              <article key={t.id}>
                <header>
                  <h2>{t.title}</h2>
                  {tools(t.id, "tickets")}
                </header>
                <small>
                  {t.location} · {supplier(t.assigned_supplier_id)}
                </small>
                <p>{t.description}</p>
                <em className={t.priority === "urgent" ? "red" : ""}>
                  {priorities[t.priority]}
                </em>
                <select
                  aria-label="מצב תקלה"
                  value={t.status}
                  onChange={(e) =>
                    run(() =>
                      save(
                        "tickets",
                        {
                          ...t,
                          status: e.target.value as keyof typeof stages,
                          updated_at: now(),
                        },
                        t,
                      ),
                    )
                  }
                >
                  <Options map={stages} />
                </select>
              </article>
            ))}
        </Cards>
      )}
      {page === 5 && (
        <>
          <h2>הרצות</h2>
          <Cards>
            {s.checklist_runs
              .filter((r) => match(r.title))
              .sort((a, b) => b.started_at!.localeCompare(a.started_at!))
              .map((r) => (
                <article key={r.id}>
                  <header>
                    <h2>{r.title}</h2>
                    <em>{r.status === "completed" ? "הושלם" : "בתהליך"}</em>
                  </header>
                  <small>
                    {new Date(r.started_at!).toLocaleString("he-IL")}
                  </small>
                  {r.completed_items!.map((x, i) => (
                    <header className="task" key={i}>
                      <label className="inline">
                        <input
                          type="checkbox"
                          checked={x.done}
                          onChange={() => run(() => toggle(r.id, i))}
                        />
                        {x.label}
                      </label>
                      <button
                        onClick={() => open({ kind: "תקלה", source: x.label })}
                      >
                        פתח תקלה מסעיף זה
                      </button>
                    </header>
                  ))}
                </article>
              ))}
          </Cards>
          <h2 className="quicktitle">תבניות</h2>
          <Cards>
            {s.checklist_templates
              .filter((c) => match(c.title))
              .map((c) => (
                <article key={c.id}>
                  <header>
                    <h2>{c.title}</h2>
                    {tools(c.id, "checklist_templates")}
                  </header>
                  <small>
                    {phases[c.phase]} · {c.items.length} סעיפים
                  </small>
                  <p>{c.items.join(" • ")}</p>
                  <button
                    className="primary"
                    onClick={() => run(() => start(c))}
                  >
                    התחלת בדיקה
                  </button>
                </article>
              ))}
          </Cards>
        </>
      )}
      {page === 6 && (
        <Cards>
          {s.suppliers
            .filter(
              (v) =>
                match(v.name, v.category, v.phone) &&
                (!filter || filter === v.type),
            )
            .map((v) => {
              const r = sc.find((x) => x.supplier_id === v.id)!;
              return (
                <article key={v.id}>
                  <header>
                    <h2>{v.name}</h2>
                    {tools(v.id, "suppliers")}
                  </header>
                  <small>
                    {kinds[v.type]} · {v.category}
                  </small>
                  <a href={"tel:" + v.phone}>{v.phone}</a>{" "}
                  <a href={"mailto:" + v.email}>{v.email}</a>
                  <p>{v.notes}</p>
                  {r.total_reviews ? (
                    <>
                      <p>
                        ★ {r.avg_quality_rating} מתוך 5 · {r.total_reviews}{" "}
                        דירוגים
                      </p>
                      <small>
                        אספקה מלאה {r.completeness_pct}% · בזמן {r.on_time_pct}%
                      </small>
                      {(r.avg_quality_rating! < 3.5 ||
                        r.completeness_pct < 80 ||
                        r.on_time_pct < 80) && (
                        <em className="red">דרוש מעקב</em>
                      )}
                    </>
                  ) : (
                    <small>טרם דורג</small>
                  )}
                </article>
              );
            })}
        </Cards>
      )}
      {page === 7 && (
        <Cards>
          {s.audit_logs
            .filter(
              (l) =>
                (!filter || l.entity_type === filter) &&
                (!action || l.action === action) &&
                match(l.action, l.reason, l.actor, l.entity_id),
            )
            .map((l) => (
              <article key={l.id}>
                <header>
                  <h2>
                    {l.action} · {entities[l.entity_type]}
                  </h2>
                  {l.action !== "אתחול" &&
                    (s.audit_logs.some(
                      (x) => x.action === "שחזור" && x.reason === l.id,
                    ) ? (
                      <em>בוטל</em>
                    ) : (
                      <button
                        onClick={() => open({ kind: "שחזור", uid: l.id })}
                      >
                        <Undo2 />
                        שחזור
                      </button>
                    ))}
                </header>
                <small>
                  {new Date(l.created_at!).toLocaleString("he-IL")} ·{" "}
                  {l.actor === "user" ? "משתמש" : l.actor}
                </small>
                <p>
                  {l.action === "שחזור"
                    ? "ביטול פעולה " + l.reason?.slice(0, 8)
                    : l.reason}
                </p>
                <details>
                  <summary>פרטי השינוי · {l.id.slice(0, 8)}</summary>
                  <pre dir="ltr">
                    {JSON.stringify(
                      { לפני: l.old_data, אחרי: l.new_data },
                      (_, v) =>
                        typeof v === "string" && v.startsWith("data:image")
                          ? "תמונה"
                          : v,
                      2,
                    )}
                  </pre>
                </details>
              </article>
            ))}
        </Cards>
      )}
    </>
  );
}
