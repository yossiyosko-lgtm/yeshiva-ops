import { CreateSelect } from "./CreateSelect";
import { arrows } from "./keyboard";
import { AmountInput } from "./AmountInput";
import { PackFields } from "./PackFields";
import { definitions } from "../services/packaging";
import { decimal } from "../services/quick";
import { Quantity } from "./Cartons";
import { tree } from "../services/tree";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { X, Plus, Trash2, Star } from "lucide-react";
import type { State, Tables } from "../types/database";
import { check, save, now, remove, undo } from "../db/localDb";
import {
  base,
  product,
  shopping,
  ticket,
  adjust,
  amount,
  order,
  receive,
  day,
  summary,
} from "../services/ops";
export const kinds = {
  product_supplier: "ספק מוצרים",
  contractor: "בעל מקצוע",
  internal_worker: "עובד פנימי",
};
export const priorities = { normal: "רגילה", urgent: "דחוף", low: "נמוכה" };
export const stages = {
  open: "פתוח",
  waiting_contractor: "ממתין לבעל מקצוע",
  in_progress: "בטיפול",
  done: "בוצע",
};
export const phases = {
  custom: "מותאם אישית",
  departure: "יציאת בחורים",
  arrival: "קליטת בחורים",
  weekly: "שבועי",
};
export type Edit = {
  kind:
    | "מוצר"
    | "ספק"
    | "עריכת סוכן"
    | "מינימום הזמנה"
    | "תקלה"
    | "תבנית"
    | "פריט לקניות"
    | "הזמנה"
    | "קליטת סחורה"
    | "רישום פחת"
    | "עדכון מלאי"
    | "מחיקה"
    | "שחזור"
    | "ביטול הזמנה";
  uid?: string;
  shoppingIds?: string[];
  source?: string;
  draftSize?: string;
  draftName?: string;
  draftQty?: string;
  draftLocation?: string;
  key?: Exclude<keyof Tables, "audit_logs">;
};
export function Options({ map }: { map: Record<string, string> }) {
  return Object.entries(map).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ));
}
function Field({
  label,
  name,
  value,
  type = "text",
  optional = false,
  min = 0,
}: {
  label: string;
  name: string;
  value?: string | number | null;
  type?: string;
  optional?: boolean;
  min?: number;
}) {
  if (type === "number")
    return (
      <label>
        {label}
        <AmountInput
          name={name}
          defaultValue={value ?? ""}
          required={!optional}
          min={min}
        />
      </label>
    );
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value ?? ""}
        required={!optional}
        min={type === "number" ? min : undefined}
        step={type === "number" ? 0.001 : undefined}
        maxLength={200}
      />
    </label>
  );
}
async function photo(f: FormData) {
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) return null;
  check(
    file.size <= 5000000 && /^image\/(jpeg|png|webp)$/.test(file.type),
    "יש לבחור תמונת JPG, PNG או WebP עד 5MB",
  );
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error("קריאת התמונה נכשלה"));
    r.readAsDataURL(file);
  });
}
export default function Editor({
  edit,
  s: live,
  close,
}: {
  edit: Edit;
  s: State;
  close: (message?: string) => void;
}) {
  const [s] = useState(live);
  const folders = tree(live);
  const checkTree = tree({
    ...live,
    inventory_folders: live.checklist_folders,
  });
  const { kind: k, uid, source, key } = edit,
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    if (k === "מוצר")
      dialog.current
        ?.querySelector<HTMLInputElement>("input[name=name]")
        ?.focus();
    if (k === "עדכון מלאי" && uid)
      dialog.current
        ?.querySelector<HTMLInputElement>("input[name=qty]")
        ?.focus();
  }, []);
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [stars, rate] = useState(5);
  const p = s.products.find((x) => x.id === uid),
    v = s.suppliers.find((x) => x.id === uid),
    t = s.tickets.find((x) => x.id === uid),
    b = s.shopping_list.find((x) => x.id === uid),
    c = s.checklist_templates.find((x) => x.id === uid);
  const sources = edit.shoppingIds
    ? s.shopping_list.filter((row) => edit.shoppingIds!.includes(row.id))
    : b
      ? [b]
      : [];
  const [selected, select] = useState(uid || ""),
    [lines, setLines] = useState<
      { id: number; p: string; source?: Tables["shopping_list"] }[]
    >(() =>
      sources.length
        ? sources.map((source, i) => ({
            id: i + 1,
            p: source.linked_product_id || "",
            source,
          }))
        : [{ id: 1, p: p?.id || "" }],
    );
  const o = live.orders.find((x) => x.id === selected),
    pending = summary(live).pending;
  const suppliers = Object.fromEntries(
      live.suppliers.map((x) => [x.id, x.name]),
    ),
    products = Object.fromEntries(live.products.map((x) => [x.id, x.name]));
  const contacts = (
    name: string,
    label: string,
    value?: string | null,
    req = false,
  ) => (
    <label>
      {label}
      <CreateSelect
        kind="supplier"
        s={live}
        name={name}
        defaultValue={value || ""}
        required={req}
      >
        <option value="">{req ? "בחירת ספק" : "ללא"}</option>
        <Options map={suppliers} />
      </CreateSelect>
    </label>
  );
  const invoice = (
    <label>
      צילום חשבונית או תעודת משלוח
      <input
        type="file"
        name="photo"
        accept="image/png,image/jpeg,image/webp"
      />
    </label>
  );
  const notes =
    k === "מוצר"
      ? p?.notes
      : k === "ספק"
        ? v?.notes
        : k === "תקלה"
          ? t?.description
          : k === "פריט לקניות" || k === "הזמנה"
            ? edit.shoppingIds
              ? sources
                  .filter((x) => x.notes)
                  .map((x) => x.item_name + " · " + x.notes)
                  .join("\n")
              : b?.notes
            : "";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      str = (n: string) => String(f.get(n) ?? "").trim(),
      num = (n: string) => decimal(str(n)),
      price = (n: string) => (str(n) ? num(n) : null);
    const required = (n: string) => {
      check(str(n), "יש למלא את שדות החובה");
      return str(n);
    };
    const notes = str("notes");
    wait(true);
    try {
      switch (k) {
        case "מוצר": {
          const name = required("name");
          check(
            !live.products.some((x) => x.id !== uid && x.name === name),
            "מוצר בשם זה כבר קיים",
          );
          check(
            !str("pref") || str("pref") !== str("backup"),
            "יש לבחור ספק חלופי שונה",
          );
          await save(
            "products",
            {
              ...(p ?? product(name)),
              name,
              folder_id: str("folder") || null,
              carton_sizes: definitions(f, required("unit")),
              category: required("category"),
              unit: required("unit"),
              current_qty: p?.current_qty ?? num("qty"),
              min_qty: num("min"),
              last_unit_price: price("price"),
              preferred_supplier_id: str("pref") || null,
              backup_supplier_id: str("backup") || null,
              notes,
              updated_at: now(),
            },
            p,
          );
          break;
        }
        case "עריכת סוכן":
        case "מינימום הזמנה":
          check(v, "הספק אינו זמין");
          await save(
            "suppliers",
            k === "עריכת סוכן"
              ? {
                  ...v,
                  agent_name: str("agent_name"),
                  agent_phone: str("agent_phone"),
                }
              : { ...v, minimum_order: price("minimum_order") },
            v,
          );
          break;
        case "ספק":
          await save(
            "suppliers",
            {
              ...(v ?? base()),
              name: required("name"),
              type: str("type") as keyof typeof kinds,
              category: str("category"),
              phone: str("phone"),
              minimum_order: price("minimum_order"),
              email: str("email"),
              active: true,
              notes,
            },
            v,
          );
          break;
        case "תקלה":
          await save(
            "tickets",
            {
              ...(t ?? ticket(required("title"), required("location"))),
              title: required("title"),
              location: required("location"),
              priority: str("priority") as keyof typeof priorities,
              status: str("status") as keyof typeof stages,
              assigned_supplier_id: str("supplier") || null,
              description: notes,
              updated_at: now(),
            },
            t,
          );
          break;
        case "פריט לקניות":
          await save(
            "shopping_list",
            {
              ...shopping(required("name"), String(num("qty")), notes),
              ...(b && {
                id: b.id,
                status: b.status,
                linked_product_id: b.linked_product_id,
                created_at: b.created_at,
              }),
            },
            b,
          );
          break;
        case "תבנית": {
          const items = str("items")
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
          check(items.length, "חסרים סעיפים");
          await save(
            "checklist_templates",
            {
              ...(c ?? base()),
              checklist_folder_id: str("locationFolder") || null,
              title: required("title"),
              phase: str("phase") as keyof typeof phases,
              items,
            },
            c,
          );
          break;
        }
        case "רישום פחת":
        case "עדכון מלאי":
          await adjust(
            required("product"),
            num("qty"),
            k === "רישום פחת"
              ? "waste"
              : str("mode") === "plus"
                ? "plus"
                : "minus",
            [str("reason"), notes].filter(Boolean).join(" • "),
          );
          break;
        case "הזמנה":
          check(
            !edit.shoppingIds || edit.shoppingIds.length === sources.length,
            "אחד הפריטים כבר אינו ברשימה",
          );
          await order(
            required("supplier"),
            str("date") || null,
            notes,
            lines.map((l) => ({
              product_id: l.p || null,
              free_text_name: l.p ? null : required("name" + l.id),
              qty_ordered: num("q" + l.id),
              unit_price: price("price" + l.id),
            })),
            f.has("draft"),
            await photo(f),
            lines.flatMap((l) => (l.source ? [l.source] : [])),
          );
          break;
        case "קליטת סחורה":
          await receive(
            selected,
            Object.fromEntries(
              live.order_items
                .filter((i) => i.order_id === selected)
                .map((i) => [i.id, num(i.id)]),
            ),
            {
              quality_rating: stars,
              on_time_status: str(
                "time",
              ) as Tables["receiving_reviews"]["on_time_status"],
              is_complete: f.has("complete"),
              defect_notes: notes,
            },
            await photo(f),
            price("total"),
          );
          break;
        case "מחיקה":
          await remove(
            key!,
            s[key!].find((x) => x.id === uid)!,
          );
          break;
        case "שחזור":
          await undo(s.audit_logs.find((x) => x.id === uid)!);
          break;
        case "ביטול הזמנה":
          await save(
            "orders",
            { ...o!, status: "cancelled", updated_at: now() },
            o,
          );
          break;
      }
      close("הפעולה נשמרה ביומן");
    } catch (err) {
      fail((err as Error).message);
      wait(false);
    }
  }
  const confirm = ["מחיקה", "שחזור", "ביטול הזמנה"].includes(k);
  return (
    <dialog ref={dialog} onCancel={() => close()}>
      <form
        onSubmit={submit}
        onKeyDown={
          k === "מוצר" ? arrows("input:not([type=hidden]),select") : undefined
        }
      >
        <header>
          <h2>
            {uid &&
            [p, v, t, b, c].some(Boolean) &&
            ["מוצר", "ספק", "תקלה", "פריט לקניות", "תבנית"].includes(k)
              ? "עריכת "
              : ""}
            {k}
          </h2>
          <button type="button" aria-label="סגירה" onClick={() => close()}>
            <X />
          </button>
        </header>
        {confirm && (
          <p>
            לאשר {k}?{" "}
            {k === "ביטול הזמנה"
              ? "סחורה שכבר התקבלה תישאר במלאי."
              : "השינוי יתועד ביומן הפעולות."}
          </p>
        )}
        {k === "מוצר" && (
          <>
            <Field
              label="שם המוצר"
              name="name"
              value={p?.name || edit.draftName}
            />
            <label>
              תיקייה
              <CreateSelect
                kind="folder"
                s={live}
                name="folder"
                defaultValue={p?.folder_id || source || ""}
              >
                <option value="">כל המלאי</option>
                {folders.options.map((f) => (
                  <option key={f.id} value={f.id}>
                    {folders.path(f.id)}
                  </option>
                ))}
              </CreateSelect>
            </label>
            <div className="pair">
              <Field label="קטגוריה" name="category" value={p?.category} />
              <Field
                label="יחידת מידה"
                name="unit"
                value={p?.unit || "יחידה"}
              />
              {!p && (
                <Field label="מלאי התחלתי" name="qty" type="number" value={0} />
              )}
              <Field
                label="סף מינימום"
                name="min"
                type="number"
                value={p?.min_qty ?? 0}
              />
              <Field
                label="מחיר ליחידה ₪"
                name="price"
                type="number"
                optional
                value={p?.last_unit_price}
              />
            </div>
            <PackFields product={p} draft={edit.draftSize} />
            {contacts("pref", "ספק מועדף", p?.preferred_supplier_id)}
            {contacts("backup", "ספק חלופי", p?.backup_supplier_id)}
          </>
        )}
        {(k === "עריכת סוכן" || k === "מינימום הזמנה") && (
          <strong>{v?.name}</strong>
        )}
        {k === "עריכת סוכן" && (
          <>
            <Field
              label="שם הסוכן"
              name="agent_name"
              optional
              value={v?.agent_name}
            />
            <Field
              label="טלפון ישיר של הסוכן"
              type="tel"
              name="agent_phone"
              optional
              value={v?.agent_phone}
            />
          </>
        )}
        {k === "ספק" && (
          <Field label="שם" name="name" value={v?.name || edit.draftName} />
        )}
        {(k === "מינימום הזמנה" || k === "ספק") && (
          <Field
            label="מינימום הזמנה (₪)"
            name="minimum_order"
            type="number"
            optional
            value={v?.minimum_order}
          />
        )}
        {k === "ספק" && (
          <>
            <label>
              סוג
              <select name="type" defaultValue={v?.type}>
                <Options map={kinds} />
              </select>
            </label>
            <Field label="תחום" name="category" optional value={v?.category} />
            <Field
              label="טלפון"
              name="phone"
              type="tel"
              optional
              value={v?.phone}
            />
            <Field
              label="דוא״ל"
              name="email"
              type="email"
              optional
              value={v?.email}
            />
          </>
        )}
        {k === "תקלה" && (
          <>
            <Field label="כותרת" name="title" value={t?.title || source} />
            <label>
              מיקום
              <input
                required
                name="location"
                list="campus-areas"
                placeholder="בחירת אזור או הקלדת מיקום ומספר חדר עדכני"
                maxLength={200}
                defaultValue={t?.location || edit.draftLocation}
              />
            </label>
            <datalist id="campus-areas">
              {[
                "בית המדרש",
                "מטבח",
                "חדר האוכל",
                "לובי הפנימייה",
                "פנימייה",
                "חדר כביסה",
                "מחסן מצעים",
                "גלריה",
                "חדר לימוד",
                "ספרייה",
                "משרד",
                "מטבחון",
                "מרפסת",
                "רחבת הכניסה",
                "חצר",
                "גינה",
              ].map((place) => (
                <option value={place} key={place} />
              ))}
            </datalist>
            <div className="pair">
              <label>
                דחיפות
                <select name="priority" defaultValue={t?.priority}>
                  <Options map={priorities} />
                </select>
              </label>
              <label>
                מצב
                <select name="status" defaultValue={t?.status}>
                  <Options map={stages} />
                </select>
              </label>
            </div>
            {contacts("supplier", "אחראי לטיפול", t?.assigned_supplier_id)}
          </>
        )}
        {k === "פריט לקניות" && (
          <>
            <Field
              label="שם הפריט"
              name="name"
              value={b?.item_name || edit.draftName}
            />
            <Field
              label="כמות"
              name="qty"
              type="number"
              min={0.001}
              value={b?.qty ?? edit.draftQty ?? 1}
            />
          </>
        )}
        {k === "תבנית" && (
          <>
            <Field label="כותרת" name="title" value={c?.title} />
            <label>
              תיקייה
              <CreateSelect
                kind="checklist"
                name="locationFolder"
                s={live}
                defaultValue={c?.checklist_folder_id || source || ""}
              >
                <option value="">כל הרשימות</option>
                {checkTree.options.map((f) => (
                  <option key={f.id} value={f.id}>
                    {checkTree.path(f.id)}
                  </option>
                ))}
              </CreateSelect>
            </label>
            <label>
              סוג
              <select name="phase" defaultValue={c?.phase}>
                <Options map={phases} />
              </select>
            </label>
            <label>
              שאלה או סעיף בכל שורה
              <textarea
                rows={5}
                required
                name="items"
                defaultValue={c?.items.join("\n")}
              />
            </label>
          </>
        )}
        {(k === "עדכון מלאי" || k === "רישום פחת") && (
          <>
            <label>
              מוצר
              <CreateSelect
                s={live}
                kind="product"
                required
                name="product"
                value={selected}
                pick={select}
              >
                <option value="">בחירת מוצר</option>
                {live.products.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.current_qty} {x.unit}
                  </option>
                ))}
              </CreateSelect>
            </label>
            {k === "רישום פחת" ? (
              <label>
                סיבה
                <select name="reason">
                  {["פג תוקף", "נשבר/נפגם", "התקלקל", "אחר"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                פעולה
                <select name="mode">
                  <option value="plus">הוספה</option>
                  <option value="minus">הפחתה</option>
                </select>
              </label>
            )}
            <Quantity
              key={selected}
              p={live.products.find((x) => x.id === selected)}
              name="qty"
              value={edit.draftQty}
              label="כמות"
              min={0.001}
            />
          </>
        )}
        {k === "הזמנה" && (
          <>
            {contacts("supplier", "ספק", p?.preferred_supplier_id, true)}
            <Field
              name="date"
              type="date"
              label="מועד אספקה צפוי"
              value={day()}
              optional
            />
            {lines.map((l) => (
              <fieldset key={l.id}>
                {l.source && <legend>{l.source.item_name}</legend>}
                <label>
                  פריט
                  <CreateSelect
                    kind="product"
                    s={live}
                    value={l.p}
                    pick={(id) =>
                      setLines(
                        lines.map((i) => (i === l ? { ...i, p: id } : i)),
                      )
                    }
                  >
                    <option value="">פריט חד־פעמי</option>
                    <Options map={products} />
                  </CreateSelect>
                </label>
                {!l.p && (
                  <Field
                    name={"name" + l.id}
                    label="שם הפריט"
                    value={l.source?.item_name || ""}
                  />
                )}
                <div className="pair">
                  <Quantity
                    key={"qty" + l.id}
                    p={live.products.find((x) => x.id === l.p)}
                    name={"q" + l.id}
                    type="number"
                    label="כמות"
                    min={0.001}
                    value={l.source?.qty ?? 1}
                  />
                  <Field
                    key={"price" + l.p}
                    name={"price" + l.id}
                    type="number"
                    label="מחיר ליחידה ₪"
                    optional
                    value={
                      live.products.find((x) => x.id === l.p)?.last_unit_price
                    }
                  />
                </div>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLines(lines.filter((i) => i !== l))}
                  >
                    <Trash2 />
                    הסרה
                  </button>
                )}
              </fieldset>
            ))}
            <button
              type="button"
              onClick={() => setLines([...lines, { id: Date.now(), p: "" }])}
            >
              <Plus />
              פריט נוסף
            </button>
            {invoice}
            <label className="inline">
              <input type="checkbox" name="draft" />
              שמירה כטיוטה
            </label>
            {!!sources.length && (
              <small>
                רק השורות שנשארו בהזמנה יוסרו מרשימת הקניות לאחר השמירה.
              </small>
            )}
          </>
        )}
        {k === "קליטת סחורה" && (
          <>
            <label>
              הזמנה
              <CreateSelect
                kind="order"
                s={live}
                required
                value={selected}
                pick={select}
              >
                <option value="">
                  {pending.length ? "בחירת הזמנה" : "אין הזמנות פתוחות"}
                </option>
                {pending.map((r) => (
                  <option key={r.id} value={r.id}>
                    {suppliers[r.supplier_id]} · {r.expected_date} ·{" "}
                    {r.id.slice(0, 4)}
                  </option>
                ))}
              </CreateSelect>
            </label>
            {o && (
              <section key={selected}>
                {live.order_items
                  .filter((i) => i.order_id === selected)
                  .map((i) => (
                    <Quantity
                      p={live.products.find((x) => x.id === i.product_id)}
                      key={i.id}
                      inline
                      name={i.id}
                      label={
                        "התקבל כעת • " +
                        (products[i.product_id!] || i.free_text_name)
                      }
                      type="number"
                      value={
                        +(i.qty_ordered - (i.qty_received || 0)).toFixed(3)
                      }
                    />
                  ))}
                <Field
                  name="total"
                  type="number"
                  label="מחיר כולל ₪"
                  optional
                  value={o.total_amount}
                />
                <div className="flex rating">
                  <span>איכות המשלוח</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      className="star"
                      type="button"
                      aria-label={n + " כוכבים"}
                      key={n}
                      onClick={() => rate(n)}
                    >
                      <Star fill={n <= stars ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
                <label>
                  עמידה בזמנים
                  <select
                    name="time"
                    defaultValue={
                      o.expected_date && o.expected_date < day()
                        ? "slightly_late"
                        : "on_time"
                    }
                  >
                    <option value="on_time">בזמן</option>
                    <option value="slightly_late">איחור קל</option>
                    <option value="very_late">איחור משמעותי</option>
                  </select>
                </label>
                <label className="inline">
                  <input type="checkbox" defaultChecked name="complete" />
                  משלוח מלא ומדויק
                </label>
                {invoice}
              </section>
            )}
          </>
        )}
        {!confirm &&
          k !== "עריכת סוכן" &&
          k !== "מינימום הזמנה" &&
          k !== "תבנית" && (
            <label>
              {k === "תקלה" ? "תיאור" : "הערות וחריגים"}
              <textarea name="notes" defaultValue={notes || ""} />
            </label>
          )}
        <footer>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {confirm ? "אישור" : k === "קליטת סחורה" ? "אישור קליטה" : "שמירה"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
