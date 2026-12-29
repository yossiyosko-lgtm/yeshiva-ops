import Selection from "../components/Selection";
import { useMemo, useState } from "react";
import { Download, CalendarDays } from "lucide-react";
import { day } from "../services/ops";
import { report } from "../services/report";
import type { Props } from "./App";
const periods = ["היום", "יומיים", "3 ימים", "שבוע", "30 יום", "טווח תאריכים"];
const labels = {
  used: "צריכה",
  received: "התקבל",
  waste: "פחת",
  zeros: "פעמים שנגמר",
  previous: "צריכה בתקופה הקודמת",
  daily: "צריכה ביום",
  opening: "מלאי פתיחה",
  closing: "מלאי בסיום",
  correction: "התאמות",
  cover: "ימי מלאי משוערים",
  ordered: "בדרך כעת",
  need: "להשלמה למינימום",
  value: "שווי כיום ב־₪",
};
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
const types = {
  used: "צריכה",
  write_off: "פחת",
  received: "קליטה",
  correction: "התאמה",
};
const fmt = (x: number | null) =>
  x === null ? "—" : x.toLocaleString("he-IL");
export default function Stats({ s, open }: Props) {
  const [period, set] = useState(3),
    [a, start] = useState(day(-6)),
    [b, end] = useState(day()),
    [q, query] = useState(""),
    [category, by] = useState(""),
    [supplier, choose] = useState(""),
    [metric, sort] = useState<Key>("used"),
    [filter, filterBy] = useState("");
  const from = period === 5 ? a : day(1 - [1, 2, 3, 7, 30][period]),
    to = period === 5 ? b : day();
  const valid = from && to && from <= to && to <= day();
  const data = useMemo(
    () => (valid ? report(s, from, to) : []),
    [s, from, to, valid],
  );
  const rows = data
    .filter(
      ({ p, events, zeros, waste }) =>
        p.name.toLowerCase().includes(q.trim().toLowerCase()) &&
        (!category || p.category === category) &&
        (!supplier ||
          [p.preferred_supplier_id, p.backup_supplier_id].includes(supplier)) &&
        (!filter ||
          (filter === "low"
            ? p.current_qty < p.min_qty
            : filter === "none"
              ? !events.length
              : filter === "waste"
                ? waste > 0
                : zeros > 0)),
    )
    .sort((a, b) =>
      metric === "cover"
        ? (a.cover ?? Infinity) - (b.cover ?? Infinity)
        : (b[metric] ?? -Infinity) - (a[metric] ?? -Infinity) ||
          a.p.name.localeCompare(b.p.name, "he"),
    );
  const max = new Map<string, number>();
  for (const r of rows)
    max.set(
      r.p.unit,
      Math.max(max.get(r.p.unit) || 0, Math.abs(r[metric] || 0)),
    );
  function download(ids?: string[]) {
    const csv = [
      ["מוצר", "קטגוריה", "יחידה", "מלאי נוכחי", ...Object.values(labels)],
      ...rows
        .filter((r) => !ids || ids.includes(r.p.id))
        .map((r) => [
          r.p.name,
          r.p.category,
          r.p.unit,
          r.p.current_qty,
          ...keys.map((k) => r[k]),
        ]),
    ]
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              (typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" : "") +
              String(v ?? "").replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = "מלאי-" + from + "-" + to + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return (
    <div className="stats">
      <article>
        <div className="periods">
          {periods.map((text, i) => (
            <button
              key={text}
              aria-pressed={period === i}
              onClick={() => set(i)}
            >
              {i === 5 && <CalendarDays />}
              {text}
            </button>
          ))}
        </div>
        {period === 5 ? (
          <div className="pair">
            <label>
              מתאריך
              <input
                type="date"
                value={a}
                max={day()}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              עד תאריך
              <input
                type="date"
                value={b}
                max={day()}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </div>
        ) : (
          <small>
            {new Date(from + "T12:00").toLocaleDateString("he-IL")} עד היום ·
            כולל היום
          </small>
        )}
        {!valid && <p role="alert">בחרו תאריכים בסדר עולה עד היום</p>}
        <div className="statfilters">
          <input
            type="search"
            placeholder="חיפוש מוצר…"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          <select
            aria-label="קטגוריה"
            value={category}
            onChange={(e) => by(e.target.value)}
          >
            <option value="">כל הקטגוריות</option>
            {[...new Set(s.products.map((p) => p.category))].sort().map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="ספק"
            value={supplier}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">כל הספקים</option>
            {s.suppliers.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            aria-label="מצב"
            value={filter}
            onChange={(e) => filterBy(e.target.value)}
          >
            <option value="">כל המוצרים</option>
            <option value="zero">נגמרו בתקופה</option>
            <option value="low">מתחת לסף כעת</option>
            <option value="none">ללא תנועה</option>
            <option value="waste">עם פחת</option>
          </select>
        </div>
      </article>
      {valid && (
        <>
          <div className="statcards">
            {[
              ["מוצרים בדוח", rows.length],
              ["נגמרו בתקופה", rows.filter((r) => r.zeros).length],
              [
                "מתחת לסף כעת",
                rows.filter((r) => r.p.current_qty < r.p.min_qty).length,
              ],
              ["מוצרים עם פחת", rows.filter((r) => r.waste).length],
            ].map(([title, n]) => (
              <div key={title}>
                {title}
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <article>
            <header>
              <label>
                מיון והצגה לפי
                <select
                  value={metric}
                  onChange={(e) => sort(e.target.value as Key)}
                >
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={() => download()} disabled={!rows.length}>
                <Download />
                CSV
              </button>
            </header>
            <small>
              לחצו על מוצר לפירוט · הפסים יחסיים לשיא באותה יחידת מידה
            </small>
            {!rows.length && <p>אין מוצרים מתאימים</p>}
            <Selection
              actions={(ids) => (
                <button onClick={() => download(ids)}>
                  ייצוא הבחירה ל־CSV
                </button>
              )}
            >
              {rows.map((r) => (
                <details
                  key={r.p.id}
                  className="statrow"
                  data-pick={r.p.id}
                  data-summary={
                    r.p.name + " · " + labels[metric] + " " + fmt(r[metric])
                  }
                >
                  <summary>
                    <span>
                      {r.p.name}
                      <small>
                        כעת {fmt(r.p.current_qty)} {r.p.unit}
                      </small>
                    </span>
                    <i>
                      <i
                        style={{
                          width:
                            (100 * Math.abs(r[metric] || 0)) /
                              (max.get(r.p.unit) || 1) +
                            "%",
                        }}
                      />
                    </i>
                    <b>
                      {fmt(r[metric])}{" "}
                      {r[metric] === null
                        ? ""
                        : metric === "cover"
                          ? "ימים"
                          : metric === "value"
                            ? "₪"
                            : metric === "zeros"
                              ? "פעמים"
                              : r.p.unit}
                    </b>
                  </summary>
                  <div className="statnumbers">
                    {keys.map((k) => (
                      <div key={k}>
                        <small>{labels[k]}</small>
                        <b>{fmt(r[k])}</b>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => open({ kind: "הזמנה", uid: r.p.id })}>
                    הזמנת {r.p.name}
                  </button>
                  {!r.events.length ? (
                    <p>לא נרשמו תנועות בתקופה</p>
                  ) : (
                    <ul>
                      {r.events.map((m) => (
                        <li key={m.id}>
                          {new Date(m.created_at!).toLocaleString("he-IL")} ·{" "}
                          {types[m.movement_type]} <bdi>{fmt(m.qty_delta)}</bdi>{" "}
                          {r.p.unit} · {m.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              ))}
            </Selection>
            <small>
              הדוח מבוסס על תנועות מתועדות ומוצרים קיימים. נגמר נספר במעבר מכמות
              חיובית לאפס. צריכה כוללת הפחתות ידניות בלבד. ימי מלאי מחושבים לפי
              הכמות הנוכחית והצריכה היומית בתקופה. שווי משוער לפי המחיר האחרון.
              קו מציין שאין מספיק נתונים.
            </small>
          </article>
        </>
      )}
    </div>
  );
}
