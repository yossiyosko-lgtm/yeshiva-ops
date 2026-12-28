import { AmountInput } from "../components/AmountInput";
import { Cartons } from "../components/Cartons";
import { useState } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import type { State, Tables } from "../types/database";
import { record, finish } from "../services/counts";
export const statuses = {
  open: "בתהליך",
  recorded: "דוח בלבד",
  applied: "המלאי עודכן",
  cancelled: "בוטלה",
};
type Line = Tables["stock_lines"];
function Row({
  line: l,
  editing,
  p,
}: {
  line: Line;
  editing: boolean;
  p?: Tables["products"];
}) {
  const [value, set] = useState(l.actual?.toString() ?? ""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  async function commit(n: number | null) {
    lock(true);
    try {
      await record(l, n);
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
    <div className="countrow">
      <div>
        <b>{l.name}</b>
        <small>
          צפוי {l.expected} {l.unit}
        </small>
      </div>
      {editing && l.actual === null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void commit(Number(value.replace(",", ".")));
          }}
        >
          <AmountInput
            aria-label={"ספירה " + l.name}
            required

            inputMode="decimal"

            min="0"
            placeholder="בפועל"
            value={value}
            onChange={(e) => set(e.target.value)}
          />
          <button
            className="primary"
            disabled={busy}
            aria-label={"שמירת כמות " + l.name}
          >
            <Check />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => commit(l.expected)}
          >
            תואם
          </button>
          <Cartons
            p={p?.unit === l.unit ? p : undefined}
            apply={(n) => set(String(n))}
          />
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
        {editing && l.actual !== null && (
          <button disabled={busy} onClick={() => commit(null)}>
            ספירה חוזרת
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
      <article>
        <h2>ספירת מלאי · {count.title}</h2>
        <small>{new Date(count.created_at).toLocaleString("he-IL")}</small>
        <p>
          נספרו {lines.length - remaining} מתוך {lines.length} ·{" "}
          {gaps === 1 ? "פער אחד" : gaps + " פערים"}
        </p>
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
        <select value={filter} onChange={(e) => by(e.target.value)}>
          <option value="">כל המוצרים</option>
          <option value="pending">טרם נספרו ({remaining})</option>
          <option value="diff">פערים ({gaps})</option>
        </select>
      </div>
      <article>
        {shown.map((l) => (
          <Row
            key={l.id + ":" + l.actual}
            line={l}
            editing={editing}
            p={s.products.find((p) => p.id === l.item_id)}
          />
        ))}
        {!shown.length && <small>אין מוצרים בתצוגה זו</small>}
      </article>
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
