import { createPortal } from "react-dom";
import { Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { definitions, replacePacks } from "../services/packaging";
import { useEffect, useRef, useId, useState } from "react";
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

function Rail({
  options,
  chosen,
  choose,
  edit,
}: {
  options: Pack[];
  chosen?: string;
  choose?: (v: Pack) => void;
  edit: (base?: string) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = rail.current!;
    const ro = new ResizeObserver(() =>
      setOverflow(el.scrollWidth > el.clientWidth + 1),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [options]);
  function open(btn: HTMLButtonElement) {
    edit(btn.form?.querySelector<HTMLInputElement>("[name=unit]")?.value);
  }
  return (
    <div className="packstrip">
      {overflow && (
        <button
          type="button"
          aria-label="ימינה"
          onClick={() =>
            rail.current?.scrollBy({ left: 130, behavior: "smooth" })
          }
        >
          <ChevronRight />
        </button>
      )}
      <div ref={rail} className="packrail">
        {options.map((v) => (
          <button
            key={code(v)}
            type="button"
            aria-pressed={choose ? chosen === code(v) : undefined}
            onClick={(e) => (choose ? choose(v) : open(e.currentTarget))}
          >
            <bdi dir="rtl">{caption(v)}</bdi>
          </button>
        ))}
      </div>
      {overflow && (
        <button
          type="button"
          aria-label="שמאלה"
          onClick={() =>
            rail.current?.scrollBy({ left: -130, behavior: "smooth" })
          }
        >
          <ChevronLeft />
        </button>
      )}
      <button
        type="button"
        aria-label="עריכת קרטונים"
        title="עריכת קרטונים"
        onClick={(e) => open(e.currentTarget)}
      >
        <Pencil />
        {!choose && "עריכת קרטונים"}
      </button>
    </div>
  );
}
export function PackFields({
  product,
  draft,
}: {
  product?: Product;
  draft?: string;
}) {
  const [options, set] = useState<Pack[]>(
    () => product?.carton_sizes || (draft ? [Number(draft)] : []),
  );
  const [base, edit] = useState<string | null>(null);
  return (
    <div className="productpacks">
      <Rail
        options={options}
        edit={(v) => edit(v || product?.unit || "יחידות")}
      />
      {options.map((v) => (
        <div hidden key={code(v)}>
          <input type="hidden" name="cartons" value={packs(v)} />
          <input
            type="hidden"
            name="packContent"
            value={typeof v === "number" ? "" : v.content}
          />
          <input
            type="hidden"
            name="packUnit"
            value={typeof v === "number" ? "" : v.unit}
          />
        </div>
      ))}
      {base !== null && (
        <PackDialog
          options={options}
          base={base}
          save={set}
          close={() => edit(null)}
        />
      )}
    </div>
  );
}
function PackDialog({
  options,
  base,
  save,
  close,
}: {
  options: Pack[];
  base: string;
  save: (list: Pack[]) => void | Promise<void>;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [rows, set] = useState(() =>
    (options.length ? options : [undefined]).map((pack, id) => ({ id, pack })),
  );
  return createPortal(
    <dialog
      ref={ref}
      className="packdialog"
      onCancel={(e) => {
        e.stopPropagation();
        close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            wait(true);
            await save(definitions(new FormData(e.currentTarget), base));
            close();
          } catch (err) {
            fail((err as Error).message);
            wait(false);
          }
        }}
      >
        <h2>עריכת קרטונים</h2>
        <small>
          לכל גודל הזינו את מספר החבילות ואת המשקל או הנפח של חבילה אחת. ללא
          תכולה, כל חבילה נספרת כיחידת מלאי אחת.
        </small>
        {rows.map(({ id, pack }) => (
          <div key={id} className="packedit">
            <label>
              חבילות בקרטון
              <input
                name="cartons"
                inputMode="numeric"
                placeholder="12"
                defaultValue={pack ? packs(pack) : ""}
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
        {error && <small role="alert">{error}</small>}
        <div className="packactions">
          <button disabled={busy} className="primary" type="submit">
            שמירת גדלים
          </button>
          <button type="button" onClick={close}>
            ביטול
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
export function InlinePacks({
  p,
  apply,
}: {
  p: Product;
  apply: (s: string) => void;
}) {
  const [editing, edit] = useState(false);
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
      <Rail
        options={options}
        chosen={chosen}
        edit={() => edit(true)}
        choose={(item) => {
          select(code(item));
          remember(p, item);
          if (active) update(item, boxes, loose);
        }}
      />
      {editing && (
        <PackDialog
          base={p.unit}
          options={p.carton_sizes!}
          close={() => edit(false)}
          save={async (list) => {
            if (JSON.stringify(list) !== JSON.stringify(p.carton_sizes)) {
              await replacePacks(p, list);
              if (active) apply("");
            }
          }}
        />
      )}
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
