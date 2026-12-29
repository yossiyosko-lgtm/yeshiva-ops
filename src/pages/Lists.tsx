import Selection from "../components/Selection";
import { batch } from "../services/batch";
import Checks from "./Checks";
import { Bulk } from "../components/Bulk";
import Inventory from "./Inventory";
import { useState, type ReactNode } from "react";
import { Pencil, Trash2, Search, Undo2 } from "lucide-react";
import { save, now } from "../db/localDb";
import {
  type Edit,
  kinds,
  priorities,
  stages,
  Options,
} from "../components/Editor";
import { summary, scores, convert } from "../services/ops";
import { type Props, adds } from "./App";
import { dateLabel } from "./Home";
const entities: Record<string, string> = {
  inventory_movements: "תנועות מלאי",
  order_items: "פריטי הזמנה",
  supplier_reviews: "דירוגים",
  checklist_folders: "תיקיות בדיקה",
  inventory_folders: "תיקיות",
  stock_counts: "ספירות מלאי",
  stock_lines: "ספירת פריט",
  notes: "פתקים",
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
import Building, { area } from "../components/Building";
export default function Lists({
  s,
  page,
  initial,
  open,
  run,
}: Props & { page: number; initial: string }) {
  const [bulk, editProducts] = useState<{
    items: typeof s.products;
    title: string;
  }>();
  const [region, selectRegion] = useState("");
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
  if (page === 5) return <Checks s={s} open={open} run={run} />;
  if (page === 1)
    return <Inventory s={s} open={open} run={run} initial={initial} />;
  const tickets =
    page === 4
      ? s.tickets.filter(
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
      : [];
  const sc = scores(s);
  return (
    <>
      {bulk && <Bulk s={s} {...bulk} close={() => editProducts(undefined)} />}
      {page === 4 && (
        <Building
          tickets={tickets}
          selected={region}
          select={selectRegion}
          add={(draftLocation) => open({ kind: "תקלה", draftLocation })}
        />
      )}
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
      <Selection
        actions={(ids, clear) => {
          const update = (op: Parameters<typeof batch>[2]) =>
            run(async () => {
              await batch(s, ids, op);
              clear();
            });
          if (page === 3)
            return (
              <>
                <button
                  className="combine"
                  onClick={() => open({ kind: "הזמנה", shoppingIds: ids })}
                >
                  המרה להזמנה אחת
                </button>
                <select
                  aria-label="עדכון מצב הקניות"
                  value=""
                  onChange={(e) =>
                    update({
                      key: "shopping_list",
                      status: e.target.value as keyof typeof shoppingStatus,
                    })
                  }
                >
                  <option disabled value="">
                    שינוי מצב
                  </option>
                  <Options map={shoppingStatus} />
                </select>
              </>
            );
          if (
            page === 2 &&
            ids.every((id) =>
              s.orders.some((o) => o.id === id && o.status === "draft"),
            )
          )
            return (
              <button
                onClick={() => update({ key: "orders", status: "ordered" })}
              >
                סימון כהוזמן
              </button>
            );
          if (page === 4)
            return (
              <select
                aria-label="עדכון מצב התקלות"
                value=""
                onChange={(e) =>
                  update({
                    key: "tickets",
                    status: e.target.value as keyof typeof stages,
                  })
                }
              >
                <option value="" disabled>
                  שינוי מצב
                </option>
                <Options map={stages} />
              </select>
            );
          if (page === 6) {
            const items = s.products.filter(
              (p) =>
                ids.includes(p.preferred_supplier_id || "") ||
                ids.includes(p.backup_supplier_id || ""),
            );
            return (
              <button
                disabled={!items.length}
                onClick={() =>
                  editProducts({ items, title: "מוצרי הספקים שנבחרו" })
                }
              >
                עריכת מוצרים ({items.length})
              </button>
            );
          }
          return null;
        }}
      >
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
                <article
                  key={o.id}
                  data-pick={o.id}
                  data-summary={
                    supplier(o.supplier_id) +
                    " · " +
                    items(o.id)
                      .map((i) => i.name + " × " + i.qty_ordered)
                      .join(", ")
                  }
                >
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
                    · <bdi dir="ltr">#{o.id.slice(0, 4)}</bdi>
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
                  match(b.item_name, b.notes) &&
                  (!filter || filter === b.status),
              )
              .map((b) => (
                <article
                  key={b.id}
                  data-pick={b.id}
                  data-summary={
                    b.item_name + " × " + b.qty + " " + (b.notes || "")
                  }
                >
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
                            status: e.target
                              .value as keyof typeof shoppingStatus,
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
            {tickets
              .filter((t) => !region || area(t.location) === region)
              .sort(
                (a, b) =>
                  Number(urgent.includes(b)) - Number(urgent.includes(a)),
              )
              .map((t) => (
                <article
                  key={t.id}
                  data-pick={t.id}
                  data-summary={t.title + " · " + t.location}
                >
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
        {page === 6 && (
          <Cards>
            {s.suppliers
              .filter(
                (v) =>
                  match(v.name, v.category, v.phone) &&
                  (!filter || filter === v.type),
              )
              .map((v) => {
                const items = s.products.filter(
                  (p) =>
                    p.preferred_supplier_id === v.id ||
                    p.backup_supplier_id === v.id,
                );
                const r = sc.find((x) => x.supplier_id === v.id)!;
                return (
                  <article
                    key={v.id}
                    data-pick={v.id}
                    data-summary={v.name + " " + (v.phone || "")}
                  >
                    <header>
                      <h2>{v.name}</h2>
                      {tools(v.id, "suppliers")}
                    </header>
                    <small>
                      {kinds[v.type]} · {v.category}
                    </small>
                    <a href={"tel:" + v.phone}>{v.phone}</a>{" "}
                    <a href={"mailto:" + v.email}>{v.email}</a>
                    <div className="supplierinfo">
                      <div>
                        <span>
                          סוכן · {v.agent_name || "לא הוגדר"}{" "}
                          {v.agent_phone && (
                            <a dir="ltr" href={"tel:" + v.agent_phone}>
                              {v.agent_phone}
                            </a>
                          )}
                        </span>
                        <button
                          onClick={() =>
                            open({ kind: "עריכת סוכן", uid: v.id })
                          }
                        >
                          <Pencil />
                          עריכת סוכן
                        </button>
                      </div>
                      <div>
                        <span>
                          מינימום הזמנה ·{" "}
                          {v.minimum_order == null
                            ? "לא הוגדר"
                            : v.minimum_order.toLocaleString("he-IL") + " ₪"}
                        </span>
                        <button
                          onClick={() =>
                            open({ kind: "מינימום הזמנה", uid: v.id })
                          }
                        >
                          <Pencil />
                          עריכת מינימום
                        </button>
                      </div>
                    </div>
                    {!!items.length && (
                      <button
                        className="supplierproducts"
                        onClick={() => editProducts({ items, title: v.name })}
                      >
                        <Pencil />
                        עריכת כל מוצרי הספק ({items.length})
                      </button>
                    )}
                    <p>{v.notes}</p>
                    {r.total_reviews ? (
                      <>
                        <p>
                          ★ {r.avg_quality_rating} מתוך 5 · {r.total_reviews}{" "}
                          דירוגים
                        </p>
                        <small>
                          אספקה מלאה {r.completeness_pct}% · בזמן{" "}
                          {r.on_time_pct}%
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
          <Journal
            logs={s.audit_logs}
            filter={filter}
            action={action}
            query={query}
            open={open}
            key={JSON.stringify([filter, action, query])}
          />
        )}
      </Selection>
    </>
  );
}
type Log = Props["s"]["audit_logs"][number];
type Snapshot = {
  id: string;
  key: string;
  value: Record<string, unknown> | null;
};
function describe(log: Log) {
  const after = (log.new_data || []) as Snapshot[],
    before = (log.old_data || []) as Snapshot[];
  const current = after.find((e) => e.id === log.entity_id) || after[0];
  const row = current?.value ?? before.find((e) => e.id === current?.id)?.value;
  const name = String(
    row?.name ||
      row?.title ||
      row?.free_text_name ||
      row?.description ||
      row?.body ||
      row?.text ||
      "",
  );
  return name;
}
function Journal({
  logs,
  filter,
  action,
  query,
  open,
}: {
  logs: Log[];
  filter: string;
  action: string;
  query: string;
  open: Props["open"];
}) {
  const [limit, more] = useState(50);
  const index = new Map(logs.map((l) => [l.id, l]));
  const undone = new Set(
    logs.filter((l) => l.action === "שחזור").map((l) => l.reason),
  );
  const rows = logs
    .map((l) => {
      const target =
        l.action === "שחזור" ? index.get(l.reason || "") : undefined;
      const title = describe(l) || (target ? describe(target) : "");
      const reason = l.action === "שחזור" ? target?.action : l.reason;
      const subject = [title, reason !== title ? reason : ""]
        .filter(Boolean)
        .join(" · ");
      return {
        l,
        subject,
        day: new Date(l.created_at!).toLocaleDateString("he-IL", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
      };
    })
    .filter(
      ({ l, subject, day }) =>
        (!filter || l.entity_type === filter) &&
        (!action || l.action === action) &&
        [day, subject, l.action, entities[l.entity_type], l.actor, l.entity_id]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  return (
    <section className="journal">
      <small>
        {rows.length
          ? rows.length + " פעולות · החדשות תחילה"
          : "אין פעולות מתאימות"}
      </small>
      {rows.slice(0, limit).map(({ l, subject, day }, i) => (
        <div key={l.id}>
          {day !== rows[i - 1]?.day && <h3>{day}</h3>}
          <div
            className="logline"
            data-pick={l.id}
            data-summary={day + " · " + l.action + " " + subject}
          >
            <time>
              {new Date(l.created_at!).toLocaleTimeString("he-IL", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}
            </time>
            <div>
              <b>{l.action}</b>{" "}
              <small>
                {entities[l.entity_type] || "מערכת"} ·{" "}
                {l.actor === "user" ? "משתמש" : l.actor}
              </small>
              {subject && <div className="subject">{subject}</div>}
            </div>
            {l.action !== "אתחול" &&
              (undone.has(l.id) ? (
                <em>בוטל</em>
              ) : (
                <button onClick={() => open({ kind: "שחזור", uid: l.id })}>
                  <Undo2 />
                  שחזור
                </button>
              ))}
            <details>
              <summary>פרטי השינוי</summary>
              <Changes log={l} />
            </details>
          </div>
        </div>
      ))}
      {rows.length > limit && (
        <button onClick={() => more(limit + 50)}>
          הצגת פעולות נוספות ({rows.length - limit})
        </button>
      )}
    </section>
  );
}
const labels: Record<string, string> = {
  minimum_order: "מינימום הזמנה",
  agent_name: "שם הסוכן",
  agent_phone: "טלפון הסוכן",
  body: "פתק",
  name: "שם",
  title: "כותרת",
  actual: "נספרו",
  expected: "צפוי",
  current_qty: "כמות במלאי",
  min_qty: "מינימום",
  qty_delta: "שינוי בכמות",
  unit: "יחידה",
  notes: "הערות",
  category: "קטגוריה",
  phone: "טלפון",
  email: "דוא״ל",
  location: "מיקום",
  price: "מחיר",
  qty: "כמות",
  description: "תיאור",
  reason: "סיבה",
  text: "תוכן",
  ordered_qty: "הוזמן",
  received_qty: "התקבל",
  total_price: "מחיר כולל",
  path: "תיקייה",
};
function Changes({ log }: { log: Log }) {
  const before = (log.old_data || []) as Snapshot[];
  return (
    <ul>
      {((log.new_data || []) as Snapshot[]).map(({ key, id, value }, i) => {
        const old = before[i]?.value;
        const row = value || old;
        return (
          <li key={key + id}>
            <b>
              {entities[key] || "רשומה"} ·{" "}
              {String(row?.name || row?.title || "")}{" "}
              {!old ? "נוסף" : !value ? "נמחק" : "עודכן"}
            </b>
            {Object.entries(labels).map(([k, label]) => {
              const a = old?.[k],
                b = value?.[k];
              if (a === b || (!a && !b && a !== 0 && b !== 0)) return null;
              return (
                <div key={k}>
                  {label} {old && <bdi>{String(a ?? "—")}</bdi>}{" "}
                  {old && value && " ← "}{" "}
                  {value && <bdi>{String(b ?? "—")}</bdi>}
                </div>
              );
            })}
          </li>
        );
      })}
    </ul>
  );
}
