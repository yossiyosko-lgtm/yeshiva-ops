import { useState, useEffect, useRef, type SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { base, product, order, day } from "../services/ops";
import { decimal } from "../services/quick";
import { check, save } from "../db/localDb";
import { AmountInput } from "./AmountInput";
import type { State } from "../types/database";
const titles = {
  supplier: "הוספת ספק חדש",
  product: "הוספת מוצר חדש",
  checklist: "הוספת תיקייה חדשה",
  folder: "הוספת תיקייה חדשה",
  order: "יצירת הזמנה חדשה",
};
type Kind = keyof typeof titles;
type Props = { kind: Kind; s: State; pick?: (id: string) => void };
export function CreateSelect({
  kind,
  s,
  pick,
  children,
  defaultValue,
  value,
  ...props
}: Props & SelectHTMLAttributes<HTMLSelectElement>) {
  const [current, set] = useState(String(defaultValue ?? ""));
  const [adding, show] = useState(false);
  const ref = useRef<HTMLSelectElement>(null);
  function choose(id: string) {
    set(id);
    pick?.(id);
  }
  const selected = String(value ?? current);
  return (
    <>
      <select
        {...props}
        ref={ref}
        value={selected}
        onChange={(e) =>
          e.target.value === "+" ? show(true) : choose(e.target.value)
        }
      >
        {children}
        <option value="+">＋ {titles[kind]}</option>
      </select>
      {adding && (
        <QuickAdd
          kind={kind}
          s={s}
          parent={selected}
          close={(id) => {
            show(false);
            if (id) choose(id);
            requestAnimationFrame(() => ref.current?.focus());
          }}
        />
      )}
    </>
  );
}
export function QuickAdd({
  kind,
  s,
  parent,
  close,
}: {
  kind: Kind;
  s: State;
  parent: string;
  close: (id?: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>("input,select")?.focus();
  }, []);
  async function create(data: FormData) {
    const get = (key: string) => String(data.get(key) || "").trim();
    const name = get("name"),
      row = base();
    if (kind === "order") {
      await order(
        get("supplier"),
        day(),
        "",
        [
          {
            product_id: get("product"),
            free_text_name: null,
            qty_ordered: decimal(get("qty")),
            unit_price: null,
          },
        ],
        false,
        null,
        undefined,
        row.id,
      );
      return row.id;
    }
    check(name, "יש להזין שם");
    if (kind === "supplier") {
      check(!s.suppliers.some((v) => v.name === name), "ספק בשם זה כבר קיים");
      await save("suppliers", {
        ...row,
        name,
        phone: get("phone"),
        type: get("type") as State["suppliers"][number]["type"],
        category: null,
        notes: null,
        email: null,
        active: true,
      });
    } else if (kind === "product") {
      check(!s.products.some((v) => v.name === name), "מוצר בשם זה כבר קיים");
      await save("products", {
        ...product(name),
        ...row,
        unit: get("unit") || "יחידה",
        category: get("category") || "כללי",
      });
    } else
      await save(
        kind === "checklist" ? "checklist_folders" : "inventory_folders",
        {
          ...row,
          name,
          parent_id: parent || null,
        },
      );
    return row.id;
  }
  return createPortal(
    <dialog
      className="quickadd"
      ref={ref}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!busy) close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (busy) return;
          wait(true);
          try {
            close(await create(new FormData(e.currentTarget)));
          } catch (err) {
            fail((err as Error).message);
            wait(false);
          }
        }}
      >
        <h2>{titles[kind]}</h2>
        {kind !== "order" && (
          <label>
            שם
            <input
              name="name"
              required
              maxLength={kind === "folder" ? 80 : 120}
            />
          </label>
        )}
        {kind === "supplier" && (
          <>
            <label>
              טלפון
              <input name="phone" type="tel" />
            </label>
            <label>
              סוג
              <select name="type">
                <option value="product_supplier">ספק מוצרים</option>
                <option value="contractor">בעל מקצוע</option>
                <option value="internal_worker">עובד פנימי</option>
              </select>
            </label>
          </>
        )}
        {kind === "product" && (
          <>
            <label>
              קטגוריה
              <input name="category" placeholder="כללי" />
            </label>
            <label>
              יחידת מידה
              <input name="unit" placeholder="יחידה" />
            </label>
          </>
        )}
        {(kind === "checklist" || kind === "folder") && (
          <small>
            בתוך{" "}
            {(kind === "checklist"
              ? s.checklist_folders
              : s.inventory_folders
            ).find((f) => f.id === parent)?.name ||
              (kind === "checklist" ? "כל הרשימות" : "כל המלאי")}
          </small>
        )}
        {kind === "order" && (
          <>
            <label>
              ספק
              <CreateSelect kind="supplier" s={s} name="supplier" required>
                <option value="">בחירת ספק</option>
                {s.suppliers.map((v) => (
                  <option value={v.id} key={v.id}>
                    {v.name}
                  </option>
                ))}
              </CreateSelect>
            </label>
            <label>
              מוצר
              <CreateSelect kind="product" s={s} name="product" required>
                <option value="">בחירת מוצר</option>
                {s.products.map((v) => (
                  <option value={v.id} key={v.id}>
                    {v.name}
                  </option>
                ))}
              </CreateSelect>
            </label>
            <label>
              כמות
              <AmountInput name="qty" defaultValue="1" required min={0.001} />
            </label>
            <small>הזמנה לפריט אחד לאספקה היום</small>
          </>
        )}
        <small>השמירה תישאר בתוקף גם אם הטופס הקודם ייסגר.</small>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="primary" disabled={busy}>
            שמירה ובחירה
          </button>
          <button type="button" disabled={busy} onClick={() => close()}>
            ביטול
          </button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
}
