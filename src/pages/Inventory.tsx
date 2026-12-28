import { useState } from "react";
import {
  FolderPlus,
  FolderClosed,
  ClipboardList,
  Plus,
  Pencil,
  Trash2,
  History,
  Search,
} from "lucide-react";
import { tree, type Folder } from "../services/tree";
import { begin, folder, moveProducts } from "../services/counts";
import type { Props } from "./App";
import Count, { statuses } from "./Count";
type Input = Pick<Props, "open" | "run" | "s"> & { initial: string };
export default function Inventory({ s, open, run, initial }: Input) {
  const [location, locate] = useState<string | null>(null),
    [q, search] = useState(""),
    [filter, by] = useState(initial),
    [selected, pick] = useState<string[]>([]),
    [editing, edit] = useState<Folder | null | undefined>(),
    [current, view] = useState(""),
    [history, show] = useState(false),
    [busy, lock] = useState(false);
  const t = tree(s),
    root = location && t.nodes.has(location) ? location : null;
  const all = t.scope(root),
    children = t.options.filter((f) => f.parent_id === root);
  const active = s.stock_counts.find((c) => c.id === current);
  const counts = [...s.stock_counts].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  const chosen = s.products.filter((p) => selected.includes(p.id));
  function navigate(id: string | null) {
    locate(id);
    search("");
    by("");
    pick([]);
    edit(undefined);
    show(false);
  }
  if (active)
    return (
      <Count
        key={active.id}
        count={active}
        s={s}
        back={() => {
          view("");
          show(true);
        }}
      />
    );
  const match = (text: string) =>
    text.toLowerCase().includes(q.trim().toLowerCase());
  const products = all
    .filter(
      (p) =>
        (filter === "low"
          ? p.current_qty < p.min_qty
          : filter === "direct"
            ? (p.folder_id ?? null) === root
            : true) &&
        match(
          [
            p.name,
            p.category,
            p.notes,
            t.path(p.folder_id),
            s.suppliers.find((v) => v.id === p.preferred_supplier_id)?.name,
          ].join(" "),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "he", { numeric: true }));
  const options = (exclude?: string) => (
    <>
      <option value="">כל המלאי</option>
      {t.options
        .filter((f) => !exclude || !t.inside(exclude, f.id))
        .map((f) => (
          <option key={f.id} value={f.id}>
            {t.path(f.id)}
          </option>
        ))}
    </>
  );
  return (
    <div className="inventory">
      <div className="invbar">
        <button
          className="primary"
          onClick={() => open({ kind: "מוצר", source: root || undefined })}
        >
          <Plus />
          מוצר חדש
        </button>
        <button onClick={() => edit(null)}>
          <FolderPlus />
          תיקייה חדשה
        </button>
        <button onClick={() => show(!history)}>
          <History />
          ספירות ({counts.filter((c) => c.status === "open").length} פתוחות)
        </button>
      </div>
      {history && (
        <article>
          <header>
            <h2>ספירות מלאי</h2>
            <button onClick={() => show(false)}>סגירה</button>
          </header>
          {!counts.length && <small>עדיין אין ספירות</small>}
          {counts.map((c) => {
            const lines = s.stock_lines.filter((l) => l.count_id === c.id);
            return (
              <button key={c.id} className="row" onClick={() => view(c.id)}>
                <div>
                  {c.title}
                  <small>
                    {new Date(c.created_at).toLocaleString("he-IL")} · נספרו{" "}
                    {lines.filter((l) => l.actual !== null).length} מתוך{" "}
                    {lines.length}
                  </small>
                </div>
                <em>{statuses[c.status]}</em>
              </button>
            );
          })}
        </article>
      )}
      <article>
        <div className="crumbs">
          <button onClick={() => navigate(null)}>כל המלאי</button>
          {t.chain(root).map((f) => (
            <span key={f.id}>
              {" "}
              / <button onClick={() => navigate(f.id)}>{f.name}</button>
            </span>
          ))}
          {root && (
            <>
              <button
                aria-label="עריכת תיקייה"
                onClick={() => edit(t.nodes.get(root))}
              >
                <Pencil />
              </button>
              <button
                aria-label="מחיקת תיקייה ריקה"
                onClick={() =>
                  open({ kind: "מחיקה", key: "inventory_folders", uid: root })
                }
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
        {editing !== undefined && (
          <form
            className="folderform"
            key={editing?.id || "new"}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run(async () => {
                await folder(
                  String(data.get("name")),
                  String(data.get("parent")) || null,
                  editing || undefined,
                );
                edit(undefined);
              });
            }}
          >
            <label>
              שם התיקייה
              <input
                required
                autoFocus
                maxLength={80}
                name="name"
                defaultValue={editing?.name}
              />
            </label>
            <label>
              בתוך תיקייה
              <select
                name="parent"
                defaultValue={editing ? editing.parent_id || "" : root || ""}
              >
                {options(editing?.id)}
              </select>
            </label>
            <button className="primary">שמירת תיקייה</button>
            <button type="button" onClick={() => edit(undefined)}>
              ביטול
            </button>
          </form>
        )}
        <div className="foldergrid">
          {children.map((f) => (
            <button key={f.id} onClick={() => navigate(f.id)}>
              <FolderClosed />
              {f.name}
              <em>{t.scope(f.id).length}</em>
            </button>
          ))}
        </div>
        <div className="scope">
          <div>
            <b>{all.length} מוצרים לספירה</b>
            <small>כולל כל תיקיות המשנה, ללא סינון</small>
          </div>
          <button
            disabled={busy || !all.length}
            className="primary"
            onClick={() => {
              lock(true);
              run(async () => {
                try {
                  view(await begin(root));
                  window.scrollTo(0, 0);
                } finally {
                  lock(false);
                }
              });
            }}
          >
            <ClipboardList />
            התחלת ספירה
          </button>
        </div>
      </article>
      <div className="toolbar">
        <label>
          <Search />
          <input
            value={q}
            placeholder="חיפוש מוצר, ספק או תיקייה…"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="סינון"
          value={filter}
          onChange={(e) => by(e.target.value)}
        >
          <option value="">כולל תיקיות משנה</option>
          <option value="direct">רק בתיקייה זו</option>
          <option value="low">מלאי נמוך</option>
        </select>
      </div>
      <header>
        <label className="inline">
          <input
            type="checkbox"
            checked={
              !!products.length &&
              products.every((p) => selected.includes(p.id))
            }
            onChange={(e) =>
              pick(e.target.checked ? products.map((p) => p.id) : [])
            }
          />
          בחירת כל המוצגים ({products.length})
        </label>
        {!!chosen.length && (
          <button onClick={() => pick([])}>ניקוי בחירה</button>
        )}
      </header>
      {!!chosen.length && (
        <form
          className="folderform"
          onSubmit={(e) => {
            e.preventDefault();
            const dest =
              String(new FormData(e.currentTarget).get("target")) || null;
            run(async () => {
              await moveProducts(chosen, dest);
              pick([]);
            });
          }}
        >
          <label>
            יעד להעברה
            <select name="target" defaultValue={root || ""}>
              {options()}
            </select>
          </label>
          <button className="primary">העברת {chosen.length} מוצרים</button>
        </form>
      )}
      {!products.length && <div className="empty">אין מוצרים להצגה</div>}
      {products.map((p) => (
        <article className="productrow" key={p.id}>
          <label className="inline">
            <input
              type="checkbox"
              aria-label={"בחירת " + p.name}
              checked={selected.includes(p.id)}
              onChange={(e) =>
                pick(
                  e.target.checked
                    ? [...selected, p.id]
                    : selected.filter((id) => id !== p.id),
                )
              }
            />
          </label>
          <div>
            <h2>{p.name}</h2>
            <small>
              {t.path(p.folder_id)} · {p.category}
            </small>
          </div>
          <div>
            <strong>{p.current_qty}</strong> {p.unit}
            <small className={p.current_qty < p.min_qty ? "shortage" : ""}>
              מינימום {p.min_qty}
            </small>
          </div>
          <div className="tools">
            <button
              aria-label="עריכה"
              onClick={() => open({ kind: "מוצר", uid: p.id })}
            >
              <Pencil />
            </button>
            <button
              aria-label="מחיקה"
              onClick={() =>
                open({ kind: "מחיקה", key: "products", uid: p.id })
              }
            >
              <Trash2 />
            </button>
          </div>
          <div className="actions">
            {(["עדכון מלאי", "רישום פחת", "הזמנה"] as const).map((kind) => (
              <button key={kind} onClick={() => open({ kind, uid: p.id })}>
                {kind}
              </button>
            ))}
          </div>
          <details>
            <summary>פרטים</summary>
            {s.suppliers.find((v) => v.id === p.preferred_supplier_id)?.name ||
              "ללא ספק"}{" "}
            · {p.last_unit_price == null ? "ללא מחיר" : "₪" + p.last_unit_price}{" "}
            {p.notes}
          </details>
        </article>
      ))}
    </div>
  );
}
