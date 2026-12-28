import { useState } from "react";
import { PackageOpen, X, Plus, Minus } from "lucide-react";
import type { Tables } from "../types/database";
import { calculate } from "../services/quick";
type Product = Tables["products"];
export function Cartons({
  p,
  apply,
}: {
  p?: Product;
  apply: (qty: number) => void;
}) {
  const [visible, show] = useState(false);
  if (!p?.carton_sizes?.length) return null;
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
  product: Product;
  apply: (n: number) => void;
  close: () => void;
}) {
  const key = "carton:" + product.id;
  const [first] = useState(() => Number(localStorage.getItem(key)));
  const options = [...product.carton_sizes!].sort(
    (a, b) => Number(b === first) - Number(a === first),
  );
  const [values, set] = useState<Record<string, string>>({}),
    [last, remember] = useState<number>(),
    [loose, extra] = useState("");
  const boxes = options.map((size) => ({
    size,
    qty: Number(values[size] || 0),
  }));
  let total = 0,
    error = "";
  try {
    total = calculate(boxes, Number(loose));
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
      <b>{product.name}</b>
      <small>אפשר לשלב כמה גדלים באותה ספירה</small>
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
          <input
            aria-label={"קרטונים של " + size}
            inputMode="numeric"
            type="number"
            min="0"
            step="1"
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
        <input
          type="number"
          min="0"
          step="0.001"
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
          סה״כ <strong>{total}</strong> {product.unit}
        </p>
      )}
      <button
        type="button"
        className="primary"
        disabled={!!error || (!Object.keys(values).length && !loose)}
        onClick={() => {
          const recent =
            last && Number(values[last]) > 0
              ? last
              : boxes.find((b) => b.qty > 0)?.size;
          if (recent) localStorage.setItem(key, String(recent));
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
        <input
          name={name}
          required
          type="number"
          inputMode="decimal"
          min={min}
          step="0.001"
          value={v}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <Cartons p={p} apply={(n) => set(String(n))} />
    </div>
  );
}
