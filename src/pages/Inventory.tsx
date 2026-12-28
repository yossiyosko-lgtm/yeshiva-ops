import { Bulk } from "../components/Bulk";
import { CreateSelect, QuickAdd } from "../components/CreateSelect";
import { Fragment } from "react";
import { arrows } from "../components/keyboard";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  FolderPlus,
  Folder,
  ClipboardCheck,
  Plus,
  Pencil,
  Trash2,
  History,
  Search,
  ArrowUp,
  Ellipsis,
  FolderInput,
  Package,
  ChevronLeft,
  X,
  Boxes,
  ShoppingBag,
  PackageMinus,
  Home,
  SlidersHorizontal,
} from "lucide-react";
import { tree, type Folder as Dir } from "../services/tree";
import { begin, folder, moveProducts } from "../services/counts";
import { useExplorer, type NodeItem } from "../components/useExplorer";
import type { Props } from "./App";
import Count, { statuses } from "./Count";
type Input = Pick<Props, "open" | "run" | "s"> & { initial: string };
export function Popup({
  close,
  children,
  x,
  y,
}: {
  close: () => void;
  children: ReactNode;
  x?: number;
  y?: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    if (x != null && y != null && innerWidth > 700) {
      el.style.margin = "0";
      el.style.right = "auto";
      el.style.bottom = "auto";
      el.style.left =
        Math.max(10, Math.min(innerWidth - el.offsetWidth - 12, x - 20)) + "px";
      el.style.top =
        Math.max(10, Math.min(innerHeight - el.offsetHeight - 12, y - 8)) +
        "px";
    }
  }, [x, y]);
  return (
    <dialog
      className={"pop " + (x != null ? "context" : "")}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>{children}</div>
    </dialog>
  );
}
export default function Inventory({ s, open, run, initial }: Input) {
  const [location, locate] = useState<string | null>(null),
    [q, search] = useState(""),
    [filter, by] = useState(initial),
    [selected, pick] = useState<string[]>([]),
    [editing, edit] = useState<Dir | null | undefined>(),
    [current, view] = useState(""),
    [history, show] = useState(false),
    [busy, lock] = useState(false),
    [moving, choose] = useState<NodeItem>(),
    [hint, say] = useState(""),
    [destQuery, find] = useState("");
  const [folderError, report] = useState("");
  useEffect(() => report(""), [editing]);
  const t = tree(s),
    root = location && t.nodes.has(location) ? location : null,
    chain = t.chain(root),
    parent = chain.at(-1)?.parent_id ?? null;
  const [grouped, setGrouped] = useState(
    () => localStorage.getItem("inventoryView") === "categories",
  );
  const [newDest, createDest] = useState(false);
  const all = t.scope(grouped ? null : root),
    children = t.options.filter((f) => f.parent_id === root);
  const active = s.stock_counts.find((c) => c.id === current);
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!active)
      list.current
        ?.querySelector<HTMLElement>(".filename")
        ?.focus({ preventScroll: true });
  }, [root, active, grouped]);
  const counts = [...s.stock_counts].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  const [bulk, editMany] = useState<{
    items: typeof s.products;
    title: string;
  }>();
  const [box, draw] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>();
  const anchor = useRef<{ x: number; y: number } | undefined>(undefined);
  const last = useRef("");
  const chosen = s.products.filter((p) => selected.includes(p.id));
  const source = (item: NodeItem) =>
    ("parent_id" in item ? item.parent_id : item.folder_id) ?? null;
  const group = (item: NodeItem) =>
    "current_qty" in item && selected.includes(item.id) ? chosen : [item];
  const valid = (item: NodeItem, dest: string | null) =>
    group(item).some((p) => source(p) !== dest) &&
    !("parent_id" in item && t.inside(item.id, dest));
  useEffect(() => {
    if (hint) {
      const n = setTimeout(() => say(""), 2900);
      return () => clearTimeout(n);
    }
  }, [hint]);
  async function move(item: NodeItem, dest: string | null) {
    if (!valid(item, dest)) {
      say("אי אפשר להעביר ליעד הזה");
      return;
    }
    choose(undefined);
    try {
      if ("parent_id" in item) await folder(item.name, dest, item);
      else
        await moveProducts(
          (selected.includes(item.id) ? chosen : [item]).filter(
            (p) => source(p) !== dest,
          ),
          dest,
        );

      pick([]);
      navigator.vibrate?.(12);
    } catch (e) {
      say((e as Error).message);
    }
  }
  const { events, drag, menu, context, showMenu } = useExplorer(move);
  function navigate(id: string | null) {
    locate(id);
    search("");
    by("");
    pick([]);
    edit(undefined);
    show(false);
    window.scrollTo(0, 0);
  }
  function start(dir: string | null) {
    lock(true);
    run(async () => {
      try {
        view(await begin(dir));
        window.scrollTo(0, 0);
      } finally {
        lock(false);
      }
    });
  }
  function chooseFor(item: NodeItem) {
    find("");
    choose(item);
  }
  function drop(dest: string | null) {
    return drag && !valid(drag.item, dest)
      ? {}
      : { "data-drop": dest || "", "data-label": t.path(dest) };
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
          : grouped || (p.folder_id ?? null) === root) &&
        match(
          [
            p.name,
            p.category,
            p.notes,
            s.suppliers.find((v) => v.id === p.preferred_supplier_id)?.name,
          ].join(" "),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "he", { numeric: true }));
  const category = (p: (typeof products)[number]) =>
    p.category?.trim() || "ללא קטגוריה";
  const sizes = new Map<string, number>();
  if (grouped) {
    products.sort((a, b) => category(a).localeCompare(category(b), "he"));
    for (const p of products)
      sizes.set(category(p), (sizes.get(category(p)) || 0) + 1);
  }
  const dirs =
    grouped || filter === "low" ? [] : children.filter((f) => match(f.name));
  const m = menu?.item;
  const ancestors = [{ id: "", name: "כל המלאי" }, ...chain];
  const destinations = [{ id: "", name: "כל המלאי" }, ...t.options];
  const up = (item: NodeItem) => t.nodes.get(source(item)!)?.parent_id ?? null;
  const heading = (name: string, close: () => void) => (
    <header>
      <h2>{name}</h2>
      <button aria-label="סגירה" onClick={close}>
        <X />
      </button>
    </header>
  );
  const dots = (item: NodeItem) => (
    <button
      className="dots"
      data-action=""
      aria-label={"פעולות עבור " + item.name}
      onClick={(e) => showMenu(item, e)}
    >
      <Ellipsis />
    </button>
  );
  return (
    <div
      className="inventory explorer"
      onPointerDown={(e) => {
        if (
          e.button !== 0 ||
          e.pointerType !== "mouse" ||
          (e.target as Element).closest(
            "button,input,select,label,.productrow,.dir,dialog,.selection,textarea",
          )
        )
          return;
        anchor.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
      }}
      onPointerMove={(e) => {
        const a = anchor.current;
        if (!a) return;
        const left = Math.min(a.x, e.clientX),
          top = Math.min(a.y, e.clientY),
          width = Math.abs(a.x - e.clientX),
          height = Math.abs(a.y - e.clientY);
        if (width + height > 5) draw({ left, top, width, height });
      }}
      onLostPointerCapture={() => {
        anchor.current = undefined;
        draw(undefined);
      }}
      onPointerUp={(e) => {
        if (!anchor.current || !box) return;
        const ids = Array.from(
          list.current?.querySelectorAll<HTMLElement>(".productrow") || [],
        )
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left <= box.left + box.width &&
              r.right >= box.left &&
              r.top <= box.top + box.height &&
              r.bottom >= box.top
            );
          })
          .map((el) => el.dataset.uid!);
        pick(
          e.ctrlKey || e.metaKey ? [...new Set([...selected, ...ids])] : ids,
        );
      }}
    >
      {box && <div className="marquee" style={box} />}
      {bulk && (
        <Bulk
          s={s}
          {...bulk}
          close={(saved) => {
            editMany(undefined);
            if (saved) pick([]);
          }}
        />
      )}
      <div className="viewmode">
        {["תיקיות", "קטגוריות"].map((name, i) => (
          <button
            key={name}
            aria-pressed={grouped === !!i}
            onClick={() => {
              setGrouped(!!i);
              localStorage.setItem(
                "inventoryView",
                i ? "categories" : "folders",
              );
              pick([]);
              search("");
              by("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <section className="exploreHead">
        <div className="invbar">
          <button
            className="primary"
            disabled={busy || !all.length}
            onClick={() => start(grouped ? null : root)}
          >
            <ClipboardCheck />
            {grouped ? "בדוק את כל המלאי" : "בדוק תיקייה זאת"}
          </button>
          <button
            onClick={() =>
              open({
                kind: "מוצר",
                source: grouped ? undefined : root || undefined,
              })
            }
          >
            <Plus />
            מוצר חדש
          </button>
          <button hidden={grouped} onClick={() => edit(null)}>
            <FolderPlus />
            תיקייה חדשה
          </button>
          <button onClick={() => show(!history)}>
            <History />
            ספירות{" "}
            {counts.some((c) => c.status === "open") && (
              <em>{counts.filter((c) => c.status === "open").length}</em>
            )}
          </button>
        </div>
        <small>
          {all.length === 1 ? "מוצר אחד לבדיקה" : all.length + " מוצרים לבדיקה"}{" "}
          · כולל תיקיות משנה
        </small>
      </section>
      {history && (
        <article>
          {heading("ספירות מלאי", () => show(false))}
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
      {!grouped && (
        <div className="pathline">
          {root && (
            <button
              className="up"
              aria-label="תיקייה אחת למעלה"
              {...drop(parent)}
              onClick={() => navigate(parent)}
            >
              <ArrowUp />
            </button>
          )}
          <div className="crumbs">
            {ancestors.map((f, i) => (
              <span key={f.id}>
                {i > 0 && <ChevronLeft />}
                <button
                  {...drop(f.id || null)}
                  onClick={() => navigate(f.id || null)}
                >
                  {i === 0 && <Home />}
                  {f.name}
                </button>
              </span>
            ))}
          </div>
          {root && dots(t.nodes.get(root)!)}
        </div>
      )}
      <div className="toolbar">
        <label>
          <Search />
          <input
            type="search"
            placeholder={grouped ? "חיפוש בכל הקטגוריות…" : "חיפוש בתיקייה זו…"}
            value={q}
            onChange={(e) => {
              search(e.target.value);
              pick([]);
            }}
          />
        </label>
        <select
          aria-label="סינון"
          value={filter}
          onChange={(e) => {
            by(e.target.value);
            pick([]);
          }}
        >
          <option value="">{grouped ? "כל הקטגוריות" : "בתיקייה זו"}</option>
          <option value="low">מלאי נמוך בכל העומק</option>
        </select>
      </div>
      {dirs.length > 0 && (
        <>
          <h2>
            תיקיות <small>{dirs.length}</small>
          </h2>
          <div className="foldergrid">
            {dirs.map((f, i) => (
              <div
                className={"dir hue" + (i % 4)}
                key={f.id}
                {...events(f)}
                {...drop(f.id)}
              >
                <button className="enterdir" onClick={() => navigate(f.id)}>
                  <Folder fill="currentColor" />
                  <span>
                    {f.name}
                    <small>
                      {t.scope(f.id).length === 1
                        ? "מוצר אחד"
                        : t.scope(f.id).length + " מוצרים"}
                    </small>
                  </span>
                </button>
                {dots(f)}
              </div>
            ))}
          </div>
        </>
      )}
      <header>
        <h2>
          מוצרים <small>{products.length}</small>
        </h2>
        {!!products.length && (
          <label className="inline">
            <input
              type="checkbox"
              checked={products.every((p) => selected.includes(p.id))}
              onChange={(e) =>
                pick(e.target.checked ? products.map((p) => p.id) : [])
              }
            />
            בחירת הכול
          </label>
        )}
      </header>
      {!!chosen.length && (
        <div className="selection">
          <span>{chosen.length} נבחרו</span>
          <button
            onClick={() => editMany({ items: chosen, title: "מוצרים מסומנים" })}
          >
            <Pencil />
            עריכה משותפת
          </button>
          <button onClick={() => chooseFor(chosen[0])}>
            <FolderInput />
            העברה לתיקייה
          </button>
          <button onClick={() => pick([])} aria-label="ניקוי בחירה">
            <X />
          </button>
        </div>
      )}
      {!products.length && !dirs.length && (
        <div className="empty">
          <Boxes />
          <h2>{q || filter ? "לא נמצאו תוצאות" : "התיקייה ריקה"}</h2>
          {!q && !filter && (
            <small>הוסיפו מוצר או תיקייה באמצעות הכפתורים למעלה</small>
          )}
        </div>
      )}
      {products.length > 0 && (
        <article
          className="filelist"
          ref={list}
          onKeyDown={arrows(".filename")}
        >
          {products.map((p, i) => (
            <Fragment key={p.id}>
              {grouped && (!i || category(products[i - 1]) !== category(p)) && (
                <h3 className="catname">
                  {category(p)} <small>{sizes.get(category(p))}</small>
                  <button
                    onClick={() =>
                      editMany({
                        title: category(p),
                        items: s.products.filter(
                          (x) => category(x) === category(p),
                        ),
                      })
                    }
                  >
                    עריכת כל הקטגוריה (
                    {
                      s.products.filter((x) => category(x) === category(p))
                        .length
                    }
                    )
                  </button>
                </h3>
              )}
              <div
                className={
                  "productrow " + (selected.includes(p.id) ? "picked" : "")
                }
                key={p.id}
                data-uid={p.id}
                {...events(p)}
              >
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
                <button
                  className="filename"
                  onClick={(e) => {
                    const from = products.findIndex(
                      (x) => x.id === last.current,
                    );
                    if (e.shiftKey && from >= 0)
                      pick(
                        products
                          .slice(Math.min(i, from), Math.max(i, from) + 1)
                          .map((x) => x.id),
                      );
                    else if (selected.length || e.ctrlKey || e.metaKey) {
                      last.current = p.id;
                      pick(
                        selected.includes(p.id)
                          ? selected.filter((id) => id !== p.id)
                          : [...selected, p.id],
                      );
                    } else showMenu(p, e);
                  }}
                >
                  <span className="pkg">
                    <Package />
                  </span>
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {grouped || filter ? t.path(p.folder_id) : p.category} ·
                      מינימום {p.min_qty}
                    </small>
                  </span>
                </button>
                <button
                  data-action=""
                  className={
                    "qty " + (p.current_qty < p.min_qty ? "shortage" : "")
                  }
                  onClick={() => open({ kind: "עדכון מלאי", uid: p.id })}
                >
                  <strong>{p.current_qty}</strong> {p.unit}
                </button>
                {dots(p)}
              </div>
            </Fragment>
          ))}
        </article>
      )}
      <small className="tip">
        גררו לתיקייה או לשם בנתיב למעלה. במגע, לחצו ארוכות והזיזו להעברה או
        שחררו לתפריט.
      </small>
      {editing !== undefined && (
        <Popup close={() => edit(undefined)}>
          {heading(editing ? "עריכת תיקייה" : "תיקייה חדשה", () =>
            edit(undefined),
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const name = String(d.get("name"));
              const dest = String(d.get("parent")) || null;
              folder(name, dest, editing || undefined)
                .then(() => {
                  edit(undefined);

                  search("");
                  by("");
                })
                .catch((e) => {
                  report(e.message);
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
              <CreateSelect
                s={s}
                kind="folder"
                name="parent"
                defaultValue={editing ? editing.parent_id || "" : root || ""}
              >
                {destinations
                  .filter(
                    (f) => !editing || !t.inside(editing.id, f.id || null),
                  )
                  .map((f) => (
                    <option value={f.id} key={f.id}>
                      {t.path(f.id || null)}
                    </option>
                  ))}
              </CreateSelect>
            </label>
            {folderError && <output role="alert">{folderError}</output>}
            <button className="primary">שמירת תיקייה</button>
          </form>
        </Popup>
      )}
      {moving && (
        <Popup close={() => choose(undefined)}>
          {heading(
            "העברה של " +
              (group(moving).length > 1
                ? group(moving).length + " מוצרים"
                : moving.name),
            () => choose(undefined),
          )}
          <input
            type="search"
            placeholder="חיפוש יעד…"
            value={destQuery}
            onChange={(e) => find(e.target.value)}
          />
          {destinations
            .filter(
              (f) =>
                valid(moving, f.id || null) &&
                t.path(f.id || null).includes(destQuery.trim()),
            )
            .map((f) => (
              <button
                className="dest"
                key={f.id}
                onClick={() => move(moving, f.id || null)}
              >
                <FolderInput />
                {t.path(f.id || null)}
              </button>
            ))}
          <button onClick={() => createDest(true)}>
            <FolderPlus />
            הוספת תיקיית יעד
          </button>
          {newDest && (
            <QuickAdd
              s={s}
              kind="folder"
              parent={grouped ? "" : root || ""}
              close={(id) => {
                createDest(false);
                if (id) void move(moving, id);
              }}
            />
          )}
          {!destinations.some(
            (f) =>
              valid(moving, f.id || null) &&
              t.path(f.id || null).includes(destQuery.trim()),
          ) && <p>אין תיקיית יעד מתאימה</p>}
        </Popup>
      )}
      {m && menu && (
        <Popup close={() => context(undefined)} x={menu.x} y={menu.y}>
          {heading(m.name, () => context(undefined))}
          {"current_qty" in m && (
            <small>
              {m.current_qty} {m.unit} ·{" "}
              {s.suppliers.find((v) => v.id === m.preferred_supplier_id)
                ?.name || "ללא ספק"}{" "}
              {m.last_unit_price != null && " · ₪" + m.last_unit_price}{" "}
              {m.notes}
            </small>
          )}
          <div className="menuitems" onClick={() => context(undefined)}>
            {"current_qty" in m ? (
              <>
                <button
                  onClick={() => {
                    last.current = m.id;
                    pick(
                      selected.includes(m.id)
                        ? selected.filter((id) => id !== m.id)
                        : [...selected, m.id],
                    );
                  }}
                >
                  {selected.includes(m.id)
                    ? "הסרה מהבחירה"
                    : "סימון כמה מוצרים"}
                </button>
                {group(m).length > 1 && (
                  <button
                    onClick={() =>
                      editMany({ title: "מוצרים מסומנים", items: chosen })
                    }
                  >
                    עריכה משותפת
                  </button>
                )}
                <button onClick={() => open({ kind: "עדכון מלאי", uid: m.id })}>
                  <SlidersHorizontal />
                  עדכון מלאי
                </button>
                <button onClick={() => open({ kind: "הזמנה", uid: m.id })}>
                  <ShoppingBag />
                  הזמנה
                </button>
                <button onClick={() => open({ kind: "רישום פחת", uid: m.id })}>
                  <PackageMinus />
                  רישום פחת
                </button>
                <button onClick={() => open({ kind: "מוצר", uid: m.id })}>
                  <Pencil />
                  עריכת מוצר
                </button>
              </>
            ) : (
              <>
                <button onClick={() => navigate(m.id)}>
                  <Folder />
                  פתיחת תיקייה
                </button>
                <button onClick={() => edit(m)}>
                  <Pencil />
                  עריכת תיקייה
                </button>
                <button
                  disabled={!t.scope(m.id).length}
                  onClick={() => start(m.id)}
                >
                  <ClipboardCheck />
                  בדוק תיקייה זאת
                </button>
              </>
            )}
            <button onClick={() => chooseFor(m)}>
              <FolderInput />
              העברה לתיקייה
              {group(m).length > 1 ? " (" + group(m).length + ")" : ""}
            </button>
            {source(m) && (
              <button onClick={() => move(m, up(m))}>
                <ArrowUp />
                העברה רמה אחת למעלה
              </button>
            )}
            <button
              className="danger"
              onClick={() =>
                open({
                  kind: "מחיקה",
                  key: "parent_id" in m ? "inventory_folders" : "products",
                  uid: m.id,
                })
              }
            >
              <Trash2 />
              מחיקה
            </button>
          </div>
        </Popup>
      )}
      {drag && (
        <>
          <div
            className="ghost"
            style={{
              left: Math.min(innerWidth - 205, Math.max(6, drag.x - 96)),
              top: drag.y < 115 ? drag.y + 34 : drag.y - 94,
            }}
          >
            {group(drag.item).length > 1
              ? group(drag.item).length + " מוצרים"
              : drag.item.name}
            <small>{drag.over || "גררו אל תיקייה"}</small>
          </div>
          {root && (
            <div className="lift">
              {ancestors
                .slice(0, -1)
                .reverse()
                .map((f) => (
                  <span key={f.id} {...drop(f.id || null)}>
                    <ArrowUp />
                    {f.name}
                  </span>
                ))}
            </div>
          )}
        </>
      )}
      {hint && (
        <div role="status" className="toast">
          {hint}
        </div>
      )}
    </div>
  );
}
