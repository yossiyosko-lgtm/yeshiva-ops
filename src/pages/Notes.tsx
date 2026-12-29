import { batch } from "../services/batch";
import Selection from "../components/Selection";
import { useState, useRef, useEffect, type PointerEvent } from "react";
import {
  StickyNote,
  Pin,
  Trash2,
  PenLine,
  Undo2,
  Sparkles,
  ShoppingCart,
  Wrench,
  PackagePlus,
  Boxes,
  Search,
} from "lucide-react";
import type { Props } from "./App";
import type { Tables } from "../types/database";
import { save, now, check } from "../db/localDb";
import { base } from "../services/ops";
import { suggest } from "../services/quick";
type Note = Tables["notes"];
function Pad({
  pic,
  draw,
}: {
  pic: string | null;
  draw: (v: string | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    active = useRef<number | null>(null);
  const [color, ink] = useState("#302850"),
    [stack, history] = useState<(string | null)[]>([]);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 800, 360);
    if (!pic) return;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = pic;
    return () => {
      img.onload = null;
    };
  }, [pic]);
  function stroke(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const el = e.currentTarget,
      r = el.getBoundingClientRect(),
      ctx = el.getContext("2d")!,
      x = ((e.clientX - r.left) * 800) / r.width,
      y = ((e.clientY - r.top) * 360) / r.height;
    if (start) {
      if (active.current !== null) return;
      active.current = e.pointerId;
      el.setPointerCapture(e.pointerId);
      ctx.beginPath();
      ctx.moveTo(x - 0.1, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
    if (active.current !== e.pointerId) return;
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  function commit(e: PointerEvent<HTMLCanvasElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    history((a) => [...a.slice(-19), pic]);
    draw(e.currentTarget.toDataURL());
  }
  return (
    <div className="sketch">
      <canvas
        ref={ref}
        width="800"
        height="360"
        aria-label="לוח שרטוט"
        onPointerDown={(e) => stroke(e, true)}
        onPointerMove={(e) => stroke(e)}
        onPointerUp={commit}
        onPointerCancel={commit}
      />
      <div className="ink">
        {["#302850", "#dc533c", "#147964"].map((c, i) => (
          <button
            key={c}
            style={{ background: c }}
            aria-pressed={c === color}
            aria-label={["סגול", "אדום", "ירוק"][i]}
            onClick={() => ink(c)}
          />
        ))}
        <button
          disabled={!stack.length}
          onClick={() => {
            draw(stack.at(-1) ?? null);
            history(stack.slice(0, -1));
          }}
        >
          <Undo2 />
          קו אחרון
        </button>
        <button
          disabled={!pic}
          onClick={() => {
            history([...stack, pic]);
            draw(null);
          }}
        >
          ניקוי
        </button>
      </div>
    </div>
  );
}
export default function Notes({ s, open }: Pick<Props, "s" | "open">) {
  const [old, edit] = useState<Note>(),
    [body, write] = useState(""),
    [pic, draw] = useState<string | null>(null),
    [sketch, show] = useState(false),
    [q, filter] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const { pack, issue, where, located, text, name, qty } = suggest(
    body,
    s.products,
  );
  function minimum(raw: string) {
    if (!/מינימום|מינימלי/.test(raw)) return null;
    const words = raw
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .toLowerCase()
      .split(" ");
    const matches = s.suppliers.filter((v) =>
      v.name
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .some(
          (w) =>
            w.length >= 3 &&
            words.includes(w) &&
            !["חברת", "בע״מ", "מוצרי", "אספקה", "שיווק"].includes(w),
        ),
    );
    const name = raw.match(
      /(?:לדבר עם|ליצור קשר עם|לשאול את)\s+(.+?)\s+(?:על|לגבי|בנוגע)/,
    )?.[1];
    if (matches.length)
      return matches.map((v) => (
        <button
          key={v.id}
          className="minlink"
          onClick={() => open({ kind: "מינימום הזמנה", uid: v.id })}
        >
          עריכת מינימום הזמנה · {v.name}
        </button>
      ));
    if (name)
      return (
        <button
          className="minlink"
          onClick={() => open({ kind: "ספק", draftName: name })}
        >
          יצירת ספק · {name} והגדרת מינימום הזמנה
        </button>
      );
    return null;
  }
  const suggestion = minimum(body);
  function load(n?: Note) {
    edit(n);
    write(n?.body || "");
    draw(n?.sketch || null);
    show(!!n?.sketch);
    fail("");
    if (n) {
      window.scrollTo(0, 0);
      input.current?.focus();
    }
  }
  const dirty = body !== (old?.body || "") || pic !== (old?.sketch ?? null);
  async function store() {
    try {
      wait(true);
      check(body.trim() || pic, "כתבו משהו או הוסיפו שרטוט");
      await save(
        "notes",
        {
          ...(old ?? base()),
          body: body.trim(),
          sketch: pic,
          pinned: old?.pinned ?? false,
          updated_at: now(),
        },
        old,
      );
      load();
      filter("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const notes = s.notes
    .filter((n) => n.body.toLowerCase().includes(q.trim().toLowerCase()))
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.updated_at.localeCompare(a.updated_at),
    );
  return (
    <div className="notebook">
      <article className="paper">
        <header>
          <h2>{old ? "עריכת פתק" : "פתק מהיר"}</h2>
          <button onClick={() => show(!sketch)}>
            <PenLine />
            {sketch ? "הסתרת שרטוט" : "שרטוט"}
          </button>
        </header>
        <textarea
          ref={input}
          rows={4}
          placeholder="מה לזכור? למשל לקנות 6 בקבוקי שמן או נזילה במטבח…"
          value={body}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy)
              void store();
          }}
        />
        {sketch && <Pad key={old?.id || "new"} pic={pic} draw={draw} />}
        {pic && !sketch && <small>שרטוט מצורף</small>}
        {text && (
          <div className="suggest">
            <b>
              <Sparkles />
              הצעות לפי המילים בפתק
            </b>
            <small>בחירה תפתח טופס לבדיקה לפני שמירה</small>
            <div className="actions">
              {suggestion || (
                <>
                  <button
                    style={{ order: issue ? -1 : 1 }}
                    onClick={() =>
                      open({ kind: "תקלה", source: text, draftLocation: where })
                    }
                  >
                    <Wrench />
                    פתיחת תקלה
                  </button>
                  <button
                    onClick={() =>
                      open({
                        kind: "פריט לקניות",
                        draftName: name,
                        draftQty: qty,
                      })
                    }
                  >
                    <ShoppingCart />
                    לקניות · {qty} × {name.slice(0, 38)}
                  </button>
                  {located ? (
                    <button
                      style={{ order: -2 }}
                      onClick={() =>
                        open({ kind: "עדכון מלאי", uid: located.id })
                      }
                    >
                      <Boxes />
                      עדכון {located.name}
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        open({ kind: "מוצר", draftName: name, draftSize: pack })
                      }
                    >
                      <PackagePlus />
                      יצירת מוצר{pack && " · " + pack + " בקרטון"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="ink">
          <button disabled={!dirty || busy} className="primary" onClick={store}>
            שמירת פתק
          </button>
          {(dirty || old) && (
            <button
              onClick={() => {
                if (!dirty || confirm("לסגור בלי לשמור את השינויים בפתק?"))
                  load();
              }}
            >
              ביטול עריכה
            </button>
          )}
        </div>
      </article>
      <div className="toolbar">
        <label>
          <Search />
          <input
            type="search"
            placeholder="חיפוש בפתקים…"
            value={q}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
      </div>
      <Selection
        actions={(ids, clear) => (
          <>
            {[true, false].map((pinned) => (
              <button
                key={String(pinned)}
                onClick={() =>
                  batch(s, ids, { key: "notes", pinned })
                    .then(clear)
                    .catch((e) => fail(e.message))
                }
              >
                {pinned ? "נעיצה" : "ביטול נעיצה"}
              </button>
            ))}
          </>
        )}
      >
        <div className="cards">
          {notes.map((n) => (
            <article key={n.id} data-pick={n.id} data-summary={n.body}>
              <header>
                <small>{new Date(n.updated_at).toLocaleString("he-IL")}</small>
                <div className="tools">
                  <button
                    aria-label={n.pinned ? "ביטול נעיצה" : "נעיצה"}
                    disabled={old?.id === n.id}
                    onClick={() =>
                      save("notes", { ...n, pinned: !n.pinned }, n).catch((e) =>
                        fail(e.message),
                      )
                    }
                  >
                    <Pin fill={n.pinned ? "currentColor" : "none"} />
                  </button>
                  <button
                    disabled={old?.id === n.id}
                    aria-label="מחיקת פתק"
                    onClick={() =>
                      open({ kind: "מחיקה", uid: n.id, key: "notes" })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              </header>
              <button
                className="noteContent"
                onClick={() => {
                  if (
                    !dirty ||
                    confirm("לעבור לפתק אחר בלי לשמור את השינויים?")
                  )
                    load(n);
                }}
              >
                {n.body}
                {n.sketch && <img src={n.sketch} alt="שרטוט" />}
              </button>
              {minimum(n.body)}
            </article>
          ))}
        </div>
      </Selection>{" "}
      {!notes.length && (
        <div className="empty">
          <StickyNote />
          אין פתקים להצגה
        </div>
      )}
    </div>
  );
}
