import { useState, useRef, useEffect } from "react";
import { change, check, now } from "../db/localDb";
import { decimal } from "../services/quick";
import { AmountInput } from "./AmountInput";
import type { State } from "../types/database";
import { CreateSelect } from "./CreateSelect";
type Product = State["products"][number];
const fields = {
  category: "קטגוריה",
  preferred_supplier_id: "ספק מועדף",
  backup_supplier_id: "ספק חלופי",
  min_qty: "סף מינימום",
  last_unit_price: "מחיר ליחידה ₪",
  notes: "הערות",
};
type Key = keyof typeof fields;
const keys = Object.keys(fields) as Key[];
export function Bulk({
  items,
  s,
  close,
  title,
}: {
  items: Product[];
  s: State;
  close: (saved?: boolean) => void;
  title: string;
}) {
  const [rows] = useState(items);
  const [selected, set] = useState<Key[]>([]);
  const [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function commit(data: FormData) {
    lock(true);
    try {
      const patch: Partial<Product> = {};
      for (const key of selected) {
        const value = String(data.get(key) ?? "").trim();
        if (key === "category") {
          check(value, "חסרה קטגוריה");
          patch.category = value;
        } else if (key === "min_qty" || key === "last_unit_price") {
          if (key === "last_unit_price" && !value) patch[key] = null;
          else {
            check(value, "חסר סף מינימום");
            patch[key] = decimal(value);
          }
        } else patch[key] = value || null;
      }
      await change(
        "products",
        rows[0].id,
        "עריכה משותפת",
        (state) => {
          const products = new Map(state.products.map((p) => [p.id, p]));
          for (const old of rows) {
            const p = products.get(old.id);
            check(
              p && JSON.stringify(p) === JSON.stringify(old),
              "המוצר " + old.name + " השתנה. יש לפתוח את העריכה מחדש",
            );
            Object.assign(p, patch);
            check(
              !p.preferred_supplier_id ||
                p.preferred_supplier_id !== p.backup_supplier_id,
              "נדרשים ספקים שונים עבור " + p.name,
            );
            p.updated_at = now();
          }
        },
        rows.length + " מוצרים · " + selected.map((k) => fields[k]).join(", "),
      );
      close(true);
    } catch (e) {
      fail((e as Error).message);
      lock(false);
    }
  }
  return (
    <dialog ref={ref} className="bulk" onCancel={() => close()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void commit(new FormData(e.currentTarget));
        }}
      >
        <h2>עריכה משותפת · {title}</h2>
        <details>
          <summary>{rows.length} מוצרים · הצגת הרשימה</summary>
          <p>{rows.map((p) => p.name).join(" · ")}</p>
        </details>
        <small>
          רק השדות המסומנים ישתנו בכל המוצרים. שדה רשות שסומן ונשאר ריק יימחק.
        </small>
        {keys.map((k) => {
          const same = rows.every((p) => p[k] === rows[0][k]),
            value = same ? String(rows[0][k] ?? "") : "";
          const supplier = k.endsWith("supplier_id"),
            active = selected.includes(k);
          return (
            <div className="bulkfield" key={k}>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() =>
                    set(
                      active
                        ? selected.filter((x) => x !== k)
                        : [...selected, k],
                    )
                  }
                />
                {fields[k]}
                <small>
                  {same
                    ? (supplier
                        ? s.suppliers.find((v) => v.id === value)?.name
                        : value) || "ללא"
                    : "ערכים שונים"}
                </small>
              </label>
              {active &&
                (supplier ? (
                  <CreateSelect
                    aria-label={fields[k]}
                    kind="supplier"
                    s={s}
                    name={k}
                    defaultValue={value}
                  >
                    <option value="">ללא</option>
                    {s.suppliers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </CreateSelect>
                ) : k === "min_qty" || k === "last_unit_price" ? (
                  <AmountInput
                    aria-label={fields[k]}
                    name={k}
                    defaultValue={value}
                    required={k === "min_qty"}
                  />
                ) : (
                  <input
                    aria-label={fields[k]}
                    name={k}
                    defaultValue={value}
                    required={k === "category"}
                  />
                ))}
            </div>
          );
        })}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="primary" disabled={busy || !selected.length}>
            שמירה לכל המוצרים ({rows.length})
          </button>
          <button type="button" onClick={() => close()}>
            ביטול
          </button>
        </footer>
      </form>
    </dialog>
  );
}
