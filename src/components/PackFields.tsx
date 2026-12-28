import { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AmountInput } from "./AmountInput";
import {
  caption,
  code,
  converted,
  packs,
  preferred,
  remember,
  units,
  type Product,
  type Pack,
} from "../services/packaging";
export function UnitField({
  unit,
  update,
}: {
  unit: string;
  update?: (s: string) => void;
}) {
  const id = useId();
  return (
    <label>
      יחידת תכולה
      <input
        name="packUnit"
        maxLength={30}
        placeholder="גרם, ליטר…"
        list={id}
        {...(update
          ? { value: unit, onChange: (e) => update(e.target.value) }
          : { defaultValue: unit })}
      />
      <datalist id={id}>
        {units.map((u) => (
          <option value={u} key={u} />
        ))}
      </datalist>
    </label>
  );
}
export function PackFields({
  product,
  draft,
}: {
  product?: Product;
  draft?: string;
}) {
  const [rows, set] = useState(() =>
    product?.carton_sizes?.length
      ? product.carton_sizes.map((pack, i) => ({ id: i, pack }))
      : [{ id: 0, pack: undefined as Pack | undefined }],
  );
  return (
    <fieldset className="packsetup">
      <legend>גדלי קרטונים</legend>
      <small>
        לכל גודל הגדירו כמה חבילות יש בקרטון. לדוגמה 12 חבילות של 500 גרם. ללא
        תכולה, כל חבילה שווה יחידת מלאי אחת.
      </small>
      {rows.map(({ id, pack }) => (
        <div key={id} className="packedit">
          <label>
            חבילות בקרטון
            <input
              name="cartons"
              inputMode="numeric"
              placeholder="12"
              defaultValue={pack ? packs(pack) : id === 0 ? draft : ""}
            />
          </label>
          <label>
            תכולה לחבילה
            <AmountInput
              name="packContent"
              placeholder="500"
              defaultValue={typeof pack === "object" ? pack.content : ""}
            />
          </label>
          <UnitField unit={typeof pack === "object" ? pack.unit : ""} />
          <button
            aria-label="הסרת גודל"
            type="button"
            onClick={() => set(rows.filter((x) => x.id !== id))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => set([...rows, { id: Date.now(), pack: undefined }])}
      >
        <Plus />
        הוספת גודל קרטון
      </button>
    </fieldset>
  );
}
export function InlinePacks({
  p,
  apply,
}: {
  p: Product;
  apply: (s: string) => void;
}) {
  const [options] = useState(() => preferred(p));
  const [chosen, select] = useState(code(options[0])),
    [boxes, setBoxes] = useState(""),
    [loose, setLoose] = useState("");
  const current = options.find((v) => code(v) === chosen)!;
  const active = !!(boxes || loose);
  function update(pack: Pack, b: string, l: string) {
    remember(p, pack);
    if (!b && !l) {
      apply("");
      return;
    }
    try {
      apply(String(converted(pack, b, l, p.unit).total));
    } catch {
      apply("");
    }
  }
  let result,
    error = "";
  try {
    result = converted(current, boxes, loose, p.unit);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <div className="inlinepacks">
      <label>
        גודל קרטון
        <select
          aria-label="גודל קרטון"
          value={chosen}
          onChange={(e) => {
            const item = options.find((o) => code(o) === e.target.value)!;
            select(code(item));
            remember(p, item);
            if (active) update(item, boxes, loose);
          }}
        >
          {options.map((v) => (
            <option key={code(v)} value={code(v)}>
              {caption(v)}
            </option>
          ))}
        </select>
      </label>
      <label>
        קרטונים
        <AmountInput
          integer
          placeholder="0"
          value={boxes}
          onChange={(e) => {
            setBoxes(e.target.value);
            update(current, e.target.value, loose);
          }}
        />
      </label>
      <label>
        בודדים
        <AmountInput
          integer
          placeholder="0"
          value={loose}
          onChange={(e) => {
            setLoose(e.target.value);
            update(current, boxes, e.target.value);
          }}
        />
      </label>
      {active && result && (
        <output aria-live="polite">
          {result.count} חבילות
          {result.physical && result.physical !== result.total + " " + p.unit
            ? " · " + result.physical
            : ""}{" "}
          · סה״כ{" "}
          <b>
            {result.total} {p.unit}
          </b>
        </output>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
