import { useState } from "react";
import { PackageOpen, X, Plus, Minus } from "lucide-react";
import type { Tables } from "../types/database";
import { AmountInput } from "./AmountInput";
import { calculate, decimal, addCartonSize } from "../services/quick";
type Product = Tables["products"];
export function Cartons({
  p,
  apply,
}: {
  p?: Product;
  apply: (qty: number) => void;
}) {
  const [visible, show] = useState(false);

  return (
    <>
      <button type="button" className="boxcalc" onClick={() => show(true)}>
        <PackageOpen />
        קרטונים
      </button>
      {visible && (
        <Calculator product={p} close={() => show(false)} apply={apply} />
      )}
    </>
  );
}
function Calculator({
  product,
  apply,
  close,
}: {
  product?: Product;
  apply: (n: number) => void;
  close: () => void;
}) {
  const key = product ? "carton:" + product.id : "";
  const [added, append] = useState<number[]>([]),
    [draft, write] = useState(""),
    [problem, report] = useState(""),
    [saving, wait] = useState(false);
  async function add() {
    if (saving) return;
    try {
      wait(true);
      const size = decimal(draft);
      if (!Number.isInteger(size) || size < 1)
        throw Error("יש להזין מספר יחידות שלם וגדול מאפס");
      if (options.includes(size)) throw Error("גודל זה כבר קיים");
      if (product) await addCartonSize(product, size);
      append((a) => [...a, size]);
      write("");
      report("");
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const [first] = useState(() => Number(localStorage.getItem(key)));
  const options = [
    ...new Set([...(product?.carton_sizes || []), ...added]),
  ].sort((a, b) => Number(b === first) - Number(a === first));
  const [values, set] = useState<Record<string, string>>({}),
    [last, remember] = useState<number>(),
    [loose, extra] = useState("");
  const boxes = options.map((size) => ({
    size,
    qty: /^[0-9]+$/.test(values[size] || "0") ? Number(values[size] || 0) : NaN,
  }));
  let total = 0,
    error = "";
  try {
    total = calculate(boxes, decimal(loose || "0"));
  } catch (e) {
    error = (e as Error).message;
  }
  function change(size: number, value: string) {
    set({ ...values, [size]: value });
    if (Number(value) > 0) remember(size);
  }
  return (
    <dialog
      className="calc"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.stopPropagation();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
      }}
    >
      <header>
        <h2>ספירה בקרטונים</h2>
        <button type="button" onClick={close}>
          <X />
        </button>
      </header>
      <b>{product?.name || "חישוב לפי אריזה"}</b>
      <small>אפשר לשלב כמה גדלים באותה ספירה</small>
      <div className="sizeEntry">
        <label>
          יחידות בקרטון
          <AmountInput
            integer
            placeholder="לדוגמה 12"
            value={draft}
            onChange={(e) => {
              write(e.target.value);
              report("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void add();
              }
            }}
          />
        </label>
        <button type="button" disabled={saving || !draft} onClick={add}>
          {product ? "שמירת גודל" : "הוספת גודל"}
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      {!options.length && (
        <small>
          {product
            ? "הוסיפו גודל ראשון כאן. הוא יישמר בכרטיס המוצר."
            : "הגודל ישמש לחישוב הנוכחי בלבד."}
        </small>
      )}
      {options.map((size) => (
        <div className="boxline" key={size}>
          <span>
            {size} בקרטון{size === first && <small>בשימוש אחרון</small>}
          </span>
          <button
            type="button"
            aria-label={"הפחתת קרטון " + size}
            onClick={() =>
              change(size, String(Math.max(0, Number(values[size] || 0) - 1)))
            }
          >
            <Minus />
          </button>
          <AmountInput
            aria-label={"קרטונים של " + size}
            integer

            min="0"

            placeholder="0"
            value={values[size] || ""}
            onChange={(e) => change(size, e.target.value)}
          />
          <button
            type="button"
            aria-label={"הוספת קרטון " + size}
            onClick={() => change(size, String(Number(values[size] || 0) + 1))}
          >
            <Plus />
          </button>
        </div>
      ))}
      <label>
        יחידות בודדות
        <AmountInput
          min="0"

          placeholder="0"
          inputMode="decimal"
          value={loose}
          onChange={(e) => extra(e.target.value)}
        />
      </label>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <p>
          סה״כ <strong>{total}</strong> {product?.unit || "יחידות"}
        </p>
      )}
      <button
        type="button"
        className="primary"
        disabled={
          saving ||
          !!draft ||
          !!error ||
          (!Object.values(values).some(Boolean) && !loose)
        }
        onClick={() => {
          const recent =
            last && Number(values[last]) > 0
              ? last
              : boxes.find((b) => b.qty > 0)?.size;
          if (recent && key) localStorage.setItem(key, String(recent));
          apply(total);
          close();
        }}
      >
        הצבת הכמות
      </button>
    </dialog>
  );
}
export function Quantity({
  p,
  name,
  label,
  value,
  min = 0,
}: {
  p?: Product;
  name: string;
  label: string;
  value?: number | string | null;
  min?: number;
  type?: string;
}) {
  const [v, set] = useState(String(value ?? ""));
  return (
    <div>
      <label>
        {label}
        <AmountInput
          name={name}
          required

          inputMode="decimal"
          min={min}

          value={v}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <Cartons p={p} apply={(n) => set(String(n))} />
    </div>
  );
}
