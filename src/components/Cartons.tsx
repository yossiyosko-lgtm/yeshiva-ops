import { useState } from "react";
import { PackageOpen, X, Plus, Minus } from "lucide-react";
import { AmountInput } from "./AmountInput";
import { InlinePacks, UnitField } from "./PackFields";
import { decimal } from "../services/quick";
import { amount } from "../services/ops";
import {
  caption,
  code,
  converted,
  packs,
  preferred,
  remember,
  makePack,
  addPack,
  type Product,
  type Pack,
} from "../services/packaging";
export function Cartons({
  p,
  apply,
}: {
  p?: Product;
  apply: (n: number) => void;
}) {
  const [visible, show] = useState(false);
  return (
    <>
      <button
        type="button"
        className="boxcalc"
        aria-label="קרטונים"
        title="חישוב כמה גדלי קרטונים יחד"
        onClick={() => show(true)}
      >
        <PackageOpen />
        <span>קרטונים</span>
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
  const base = product?.unit || "יחידה";
  const [options, setOptions] = useState<Pack[]>(() =>
    product ? preferred(product) : [],
  );
  const [first] = useState(() =>
    product ? localStorage.getItem("carton:" + product.id) : null,
  );
  const [draft, write] = useState(""),
    [weight, weigh] = useState(""),
    [unit, measure] = useState(""),
    [problem, report] = useState(""),
    [saving, wait] = useState(false);
  const [values, set] = useState<Record<string, string>>({}),
    [last, used] = useState<Pack>(),
    [loose, extra] = useState("");
  async function add() {
    if (saving) return;
    try {
      wait(true);
      const pack = makePack(decimal(draft), weight, unit.trim(), base);
      if (options.some((v) => code(v) === code(pack)))
        throw Error("גודל זה כבר קיים");
      if (product) await addPack(product, pack);
      setOptions([...options, pack]);
      write("");
      weigh("");
      measure("");
      report("");
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  let total = 0,
    error = "";
  try {
    total = decimal(loose || "0");
    for (const pack of options)
      total += converted(pack, values[code(pack)] || "0", "0", base).total;
    total = amount(+total.toFixed(3));
  } catch (e) {
    error = (e as Error).message;
  }
  function change(pack: Pack, value: string) {
    set({ ...values, [code(pack)]: value });
    if (Number(value) > 0) used(pack);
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
        <button type="button" aria-label="סגירת מחשבון" onClick={close}>
          <X />
        </button>
      </header>
      <b>{product?.name || "חישוב לפי אריזה"}</b>
      <small>
        אפשר לשלב כמה גדלים. ללא תכולה, חבילה אחת שווה יחידת מלאי אחת.
      </small>
      <div className="packedit">
        <label>
          חבילות בקרטון
          <AmountInput
            integer
            aria-label="חבילות בקרטון"
            placeholder="12"
            value={draft}
            onChange={(e) => {
              write(e.target.value);
              report("");
            }}
          />
        </label>
        <label>
          תכולה לחבילה
          <AmountInput
            placeholder="500"
            value={weight}
            onChange={(e) => weigh(e.target.value)}
          />
        </label>
        <UnitField unit={unit} update={measure} />
      </div>
      <button
        type="button"
        className="newpack"
        disabled={saving || !draft}
        onClick={add}
      >
        <Plus />
        {product ? "שמירת גודל" : "הוספת גודל"}
      </button>
      {problem && <p role="alert">{problem}</p>}
      {!options.length && (
        <small>
          {product
            ? "הגודל יישמר בכרטיס המוצר."
            : "הגודל ישמש לחישוב הנוכחי בלבד."}
        </small>
      )}
      {options.map((pack) => {
        const key = code(pack),
          n = values[key] || "",
          label = typeof pack === "number" ? packs(pack) : caption(pack);
        return (
          <div className="boxline" key={key}>
            <span>
              {caption(pack)}
              {first === key && <small>בשימוש אחרון</small>}
            </span>
            <button
              type="button"
              aria-label={"הפחתת קרטון " + label}
              onClick={() =>
                change(pack, String(Math.max(0, Number(n || 0) - 1)))
              }
            >
              <Minus />
            </button>
            <AmountInput
              integer
              aria-label={"קרטונים של " + label}
              placeholder="0"
              value={n}
              onChange={(e) => change(pack, e.target.value)}
            />
            <button
              type="button"
              aria-label={"הוספת קרטון " + label}
              onClick={() => change(pack, String(Number(n || 0) + 1))}
            >
              <Plus />
            </button>
          </div>
        );
      })}
      <label>
        יתרה ב{base}
        <AmountInput
          aria-label="יחידות בודדות"
          placeholder="0"
          value={loose}
          onChange={(e) => extra(e.target.value)}
        />
      </label>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <p>
          סה״כ <strong>{total}</strong> {base}
        </p>
      )}
      <button
        type="button"
        className="primary"
        disabled={
          saving ||
          !!(draft || weight || unit || error) ||
          (!Object.values(values).some(Boolean) && !loose)
        }
        onClick={() => {
          const recent =
            last && Number(values[code(last)]) > 0
              ? last
              : options.find((v) => Number(values[code(v)]) > 0);
          if (recent && product) remember(product, recent);
          apply(total);
          close();
        }}
      >
        הצבת הכמות
      </button>
    </dialog>
  );
}
export function QuickQuantity({
  p,
  name,
  label,
  value,
  set,
  min = 0,
  inline = false,
}: {
  p?: Product;
  name?: string;
  label: string;
  value: string;
  set: (s: string) => void;
  min?: number;
  inline?: boolean;
}) {
  const [revision, reset] = useState(0);
  const enabled = inline && p && !!p.carton_sizes?.length;
  function manual(v: string) {
    reset((x) => x + 1);
    set(v);
  }
  return (
    <div className={enabled ? "haspacks" : "plainqty"}>
      {enabled && (
        <>
          {name && <b>{label}</b>}
          <InlinePacks
            key={revision + JSON.stringify(p.carton_sizes)}
            p={p}
            apply={set}
          />
        </>
      )}
      <label>
        {enabled ? "סה״כ (" + p.unit + ")" : name ? label : null}
        <AmountInput
          name={name}
          aria-label={label}
          placeholder={name ? "כמות" : "בפועל"}
          required
          min={min}
          value={value}
          onChange={(e) => manual(e.target.value)}
        />
      </label>
      <Cartons p={p} apply={(n) => manual(String(n))} />
    </div>
  );
}
export function Quantity({
  p,
  name,
  label,
  value,
  min,
  inline,
}: {
  p?: Product;
  name: string;
  label: string;
  value?: number | string | null;
  min?: number;
  type?: string;
  inline?: boolean;
}) {
  const [v, set] = useState(String(value ?? ""));
  return (
    <QuickQuantity
      p={p}
      name={name}
      label={label}
      min={min}
      value={v}
      set={set}
      inline={inline}
    />
  );
}
