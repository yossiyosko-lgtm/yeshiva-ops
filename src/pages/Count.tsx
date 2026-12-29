import Selection from "../components/Selection";
import { QuickQuantity } from "../components/Cartons";
import { arrows } from "../components/keyboard";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Search, Pencil } from "lucide-react";
import type { State, Tables } from "../types/database";
import { record, finish, correct } from "../services/counts";
export const statuses = {
  open: "בתהליך",
  recorded: "דוח בלבד",
  applied: "המלאי עודכן",
  cancelled: "בוטלה",
};
type Line = Tables["stock_lines"];
function Row({
  line: l,
  status,
  p,
}: {
  line: Line;
  status: Tables["stock_counts"]["status"];
  p?: Tables["products"];
}) {
  const [revising, edit] = useState(false);
  const editing = status === "open";
  const [value, set] = useState(l.actual?.toString() ?? ""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  async function commit(n: number | null) {
    lock(true);
    try {
      if (editing) await record(l, n);
      else if (n !== null) await correct(l, status, n);
      edit(false);
      fail("");
      set(n?.toString() ?? "");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  const diff = l.actual === null ? null : +(l.actual - l.expected).toFixed(3);
  return (
    <div
      className="countrow"
      data-pick={l.id}
      data-summary={l.name + " · " + (l.actual ?? "טרם נספר") + " " + l.unit}
    >
      <div>
        <b>{l.name}</b>
        <small>
          צפוי {l.expected} {l.unit}
        </small>
      </div>
      {((editing && l.actual === null) || revising) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void commit(Number(value.replace(",", ".")));
          }}
        >
          <QuickQuantity
            inline
            p={p?.unit === l.unit ? p : undefined}
            label={"ספירה " + l.name}
            value={value}
            set={set}
          />
          {revising && !editing && (
            <small className="impact">
              {status === "recorded"
                ? "עדכון הדוח בלבד"
                : "שינוי במלאי הנוכחי לאחר השמירה: " +
                  (value
                    ? (+(Number(value.replace(",", ".")) - l.actual!).toFixed(
                        3,
                      )).toLocaleString("he-IL", { signDisplay: "always" }) +
                      " " +
                      l.unit
                    : "—")}
            </small>
          )}
          <button
            className="primary"
            disabled={busy}
            aria-label={"שמירת כמות " + l.name}
          >
            <Check />
            {revising && "שמירה"}
          </button>
          {revising && (
            <button
              type="button"
              onClick={() => {
                edit(false);
                set(String(l.actual));
                fail("");
              }}
            >
              ביטול
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              revising ? set(String(l.expected)) : commit(l.expected)
            }
          >
            תואם
          </button>
        </form>
      )}
      <div>
        {l.actual === null ? (
          <small>טרם נספר</small>
        ) : (
          <em className={diff ? "red" : ""}>
            נספרו {l.actual} ·{" "}
            {diff ? (
              <span>
                פער{" "}
                <bdi dir="ltr">
                  {diff > 0 ? "+" : ""}
                  {diff}
                </bdi>
              </span>
            ) : (
              "תואם"
            )}
          </em>
        )}
        {status !== "cancelled" && l.actual !== null && !revising && (
          <button
            className="lineedit"
            aria-label={"עריכת ספירה " + l.name}
            onClick={() => edit(true)}
          >
            <Pencil />
            עריכה
          </button>
        )}
        {editing && revising && l.actual !== null && (
          <button disabled={busy} onClick={() => commit(null)}>
            ניקוי ספירה
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default function Count({
  count,
  s,
  back,
}: {
  count: Tables["stock_counts"];
  s: State;
  back: () => void;
}) {
  const list = useRef<HTMLElement>(null);
  const fields = ".countrow form > div > label > input, .countrow .lineedit";
  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(
        ".countrow form > div > label > input, .lineedit",
      )
      ?.focus({ preventScroll: true });
  }, []);
  const [filter, by] = useState(""),
    [q, search] = useState(""),
    [error, fail] = useState(""),
    [confirm, ask] = useState<"applied" | "recorded" | "cancelled">();
  const lines = s.stock_lines
    .filter((l) => l.count_id === count.id)
    .sort((a, b) => a.name.localeCompare(b.name, "he", { numeric: true }));
  const remaining = lines.filter((l) => l.actual === null).length,
    different = (l: Line) => l.actual !== null && l.actual !== l.expected,
    gaps = lines.filter(different).length;
  const editing = count.status === "open";
  const shown = lines.filter(
    (l) =>
      (filter === "pending"
        ? l.actual === null
        : filter === "diff"
          ? different(l)
          : true) &&
      (l.name + " " + l.path).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="inventory">
      <header>
        <button onClick={back}>
          <ArrowRight />
          חזרה למלאי
        </button>
        <em>{statuses[count.status]}</em>
      </header>
      <article className="countsummary">
        <h2>ספירת מלאי · {count.title}</h2>
        <small>{new Date(count.created_at).toLocaleString("he-IL")}</small>
        <p>
          נספרו {lines.length - remaining} מתוך {lines.length} ·{" "}
          {gaps === 1 ? "פער אחד" : gaps + " פערים"}
        </p>
        <div className="counttabs">
          {[
            ["", "הכול", lines.length],
            ["pending", "נותרו", remaining],
            ["diff", "פערים", gaps],
          ].map(([k, title, n]) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => by(String(k))}
            >
              {title} <b>{n}</b>
            </button>
          ))}
        </div>
        <progress max={lines.length} value={lines.length - remaining} />
        {editing && (
          <small>
            לחצו על ״תואם״ או הזינו כמות ואשרו ב־✓. כל אישור נשמר וניתן להמשיך
            מאוחר יותר דרך ״ספירות״.
          </small>
        )}
      </article>
      <div className="toolbar countfilters">
        <label>
          <Search />
          <input
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="חיפוש בספירה…"
          />
        </label>
      </div>
      <Selection>
        <article className="countitems" ref={list} onKeyDown={arrows(fields)}>
          {shown.map((l) => (
            <Row
              key={l.id + ":" + l.actual + count.status}
              line={l}
              status={count.status}
              p={s.products.find((p) => p.id === l.item_id)}
            />
          ))}
          {!shown.length && <small>אין מוצרים בתצוגה זו</small>}
        </article>
      </Selection>
      {editing && (
        <article>
          {confirm ? (
            <>
              <p>
                {confirm === "applied"
                  ? "לעדכן את כמויות המלאי לפי הספירה? יירשמו " +
                    gaps +
                    " תיקוני מלאי."
                  : confirm === "cancelled"
                    ? "לבטל את הספירה ללא שינוי מלאי?"
                    : "לסגור ולשמור דוח ללא שינוי המלאי?"}
              </p>
              <div className="invbar">
                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      await finish(count.id, confirm, lines);
                      ask(undefined);
                      window.scrollTo(0, 0);
                    } catch (e) {
                      fail((e as Error).message);
                      ask(undefined);
                    }
                  }}
                >
                  אישור
                </button>
                <button onClick={() => ask(undefined)}>חזרה</button>
              </div>
            </>
          ) : (
            <div className="invbar">
              <button
                disabled={!!remaining}
                className="primary"
                onClick={() => ask("applied")}
              >
                סיום ועדכון מלאי
              </button>
              <button disabled={!!remaining} onClick={() => ask("recorded")}>
                שמירת דוח בלבד
              </button>
              <button onClick={() => ask("cancelled")}>ביטול ספירה</button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </article>
      )}
    </div>
  );
}
