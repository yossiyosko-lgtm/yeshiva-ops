import Selection from "../components/Selection";
import {
  Boxes,
  Truck,
  ShoppingCart,
  Wrench,
  PackageCheck,
  Trash2,
  ArrowLeft,
  Clock3,
  Package,
  MapPin,
  ChevronLeft,
} from "lucide-react";
import { summary, day } from "../services/ops";
import { stages, type Edit } from "../components/Editor";
import type { Props } from "./App";
import type { ReactNode } from "react";
export const dateLabel = (d: string | null) =>
  d === day()
    ? "היום"
    : d === day(-1)
      ? "אתמול"
      : d
        ? new Date(d).toLocaleDateString("he-IL")
        : "ללא תאריך";
export default function Home({ s, go, open }: Props) {
  const { open: active, urgent, low, today, late } = summary(s);
  const panel = (title: string, i: number, body: ReactNode[], f = "") => (
    <article className="panel">
      <header>
        <h2>{title}</h2>
        <button onClick={() => go(i, f)}>
          לכל {i === 1 ? "המוצרים" : i === 2 ? "ההזמנות" : "התקלות"}
          <ArrowLeft />
        </button>
      </header>
      {body.length ? body : <small>הכול מעודכן</small>}
    </article>
  );
  const metrics: [typeof Boxes, string, number, string, number, string][] = [
    [
      Wrench,
      "תקלות פתוחות",
      active.length,
      urgent.length === 1 ? "תקלה דחופה אחת" : urgent.length + " דחופות",
      4,
      "active",
    ],
    [Boxes, "מלאי נמוך", low.length, "מתחת לסף המינימום", 1, "low"],
    [Truck, "אספקות להיום", today.length, "ממתינות לקליטה", 2, "today"],
    [Clock3, "הזמנות באיחור", late.length, "עבר מועד האספקה", 2, "late"],
  ];
  const quick: [typeof Boxes, string, Edit["kind"]][] = [
    [PackageCheck, "קליטת סחורה", "קליטת סחורה"],
    [Wrench, "פתיחת תקלה", "תקלה"],
    [Trash2, "רישום פחת", "רישום פחת"],
    [ShoppingCart, "הוספה לקניות", "פריט לקניות"],
  ];
  return (
    <>
      <div className="metrics">
        {metrics.map(([I, n, v, h, i, f], j) => (
          <button key={n} className={"m" + j} onClick={() => go(i, f)}>
            <span className="symbol">
              <I />
            </span>
            {n}
            <strong>{v}</strong>
            <small>{h}</small>
          </button>
        ))}
      </div>
      <h2 className="quicktitle">פעולות מהירות</h2>
      <div className="quick">
        {quick.map(([I, n, k]) => (
          <button key={n} onClick={() => open({ kind: k })}>
            <I />
            {n}
            <ChevronLeft />
          </button>
        ))}
      </div>
      <Selection>
        <div className="panels">
          {panel(
            "תקלות לטיפול",
            4,
            [...urgent, ...active.filter((t) => t.priority !== "urgent")]
              .slice(0, 4)
              .map((t) => (
                <button
                  className="row"
                  key={t.id}
                  data-pick={t.id}
                  onClick={() => open({ kind: "תקלה", uid: t.id })}
                >
                  <span className={"dot " + t.priority} />
                  <div>
                    {t.title}
                    <small>
                      <MapPin />
                      {t.location}
                    </small>
                  </div>
                  <em className={t.priority === "urgent" ? "red" : ""}>
                    {t.priority === "urgent" ? "דחוף" : stages[t.status]}
                  </em>
                </button>
              )),
            "active",
          )}
          {panel(
            "מלאי מתחת למינימום",
            1,
            low.slice(0, 4).map((p) => (
              <button
                className="row"
                key={p.id}
                data-pick={p.id}
                onClick={() => open({ kind: "עדכון מלאי", uid: p.id })}
              >
                <span className="box">
                  <Package />
                </span>
                <div>
                  {p.name}
                  <small>
                    {p.category} · מינימום {p.min_qty} {p.unit}
                  </small>
                </div>
                <div className="stock">
                  {p.current_qty} {p.unit}
                  <progress value={p.current_qty} max={p.min_qty} />
                </div>
              </button>
            )),
            "low",
          )}
          {panel(
            "אספקות להיום ובאיחור",
            2,
            [...late, ...today].map((o) => (
              <button
                className="row"
                key={o.id}
                data-pick={o.id}
                onClick={() => open({ kind: "קליטת סחורה", uid: o.id })}
              >
                <Truck />
                <div>
                  {s.suppliers.find((x) => x.id === o.supplier_id)?.name}
                  <small>
                    {s.order_items
                      .filter((i) => i.order_id === o.id)
                      .map(
                        (i) =>
                          s.products.find((p) => p.id === i.product_id)?.name ||
                          i.free_text_name,
                      )
                      .join(", ")}
                  </small>
                </div>
                <em className={late.includes(o) ? "red" : ""}>
                  {late.includes(o) ? "באיחור · " : ""}
                  {dateLabel(o.expected_date)}
                </em>
                <ChevronLeft />
              </button>
            )),
          )}
        </div>
      </Selection>
    </>
  );
}
