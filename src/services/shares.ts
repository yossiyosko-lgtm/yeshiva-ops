import type { State } from "../types/database";
import { demo, change, read, now, check } from "../db/localDb";
import { movement, summary, day } from "./ops";
import { tree } from "./tree";
import { report } from "./report";
export const sections = [
  "מבט על",
  "מלאי",
  "הזמנות",
  "רשימת קניות",
  "תקלות",
  "רשימות בדיקה",
  "ספקים וצוות",
  "יומן פעולות",
  "פתקים",
  "סטטיסטיקה",
];
export const captions: Record<string, string> = {
  stock: "כמות במלאי",
  unit: "יחידה",
  category: "קטגוריה",
  note: "הערות",
  quantity: "כמות",
  location: "מיקום",
  description: "תיאור",
  steps: "סעיפים",
  phone: "טלפון",
  body: "תוכן",
  status: "מצב",
  date: "תאריך",
  used: "צריכה ב־30 יום",
  received: "קליטות ב־30 יום",
  count: "כמות",
  lines: "פריטים",
};
export type Link = {
  name: string;
  token: string;
  admin: string;
  pages: number[];
  folders: Record<string, string[]>;
  edit: boolean;
  children: boolean;
};
export type Row = {
  key: string;
  title: string;
  path: string;
  fields: Record<string, string>;
  allow: string[];
};
export type Snapshot = {
  name: string;
  edit: boolean;
  sections: { page: number; title: string; rows: Row[] }[];
};
export type Patch = { key: string; field: string; old: string; value: string };
const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
export const makeLink = (): Link => ({
  name: "",
  token: token(),
  admin: token(),
  pages: [],
  folders: {},
  edit: false,
  children: true,
});
export function folderTree(s: State, i: number) {
  return tree({
    ...s,
    inventory_folders: i === 5 ? s.checklist_folders : s.inventory_folders,
  });
}
export function project(s: State, l: Link): Snapshot {
  return {
    name: l.name,
    edit: l.edit,
    sections: l.pages.map((page) => {
      const rows: Row[] = [];
      const t = folderTree(s, page);
      const roots = l.folders[page];
      function add(
        id: string,
        title: string,
        fields: Record<string, string>,
        allow: string[] = [],
        folder?: string | null,
      ) {
        const chain = folder ? t.chain(folder) : [];
        const index = roots ? chain.findIndex((x) => roots.includes(x.id)) : -1;
        if (
          roots &&
          (index < 0 || (!l.children && !roots.includes(folder || "")))
        )
          return;
        rows.push({
          title,
          key: page + "/" + id,
          fields,
          allow: l.edit ? allow : [],
          path: chain
            .slice(Math.max(index, 0))
            .map((x) => x.name)
            .join(" / "),
        });
      }
      if (page === 0) {
        const totals = summary(s);
        for (const [k, n] of Object.entries({
          "מוצרים במלאי": s.products.length,
          "מתחת למינימום": totals.low.length,
          "תקלות פתוחות": totals.open.length,
          "הזמנות פתוחות": totals.pending.length,
        }))
          add(k, k, { count: String(n) });
      }
      if (page === 1)
        for (const p of s.products)
          add(
            p.id,
            p.name,
            {
              stock: String(p.current_qty),
              unit: p.unit,
              category: p.category,
            },
            ["stock", "category"],
            p.folder_id,
          );
      if (page === 2)
        for (const o of s.orders)
          add(
            o.id,
            s.suppliers.find((v) => v.id === o.supplier_id)?.name || "הזמנה",
            {
              date: o.expected_date || "",
              lines: s.order_items
                .filter((x) => x.order_id === o.id)
                .map(
                  (x) =>
                    (s.products.find((p) => p.id === x.product_id)?.name ||
                      x.free_text_name) +
                    " × " +
                    x.qty_ordered,
                )
                .join("\n"),
              note: o.notes || "",
            },
            ["note"],
          );
      if (page === 3)
        for (const b of s.shopping_list)
          add(
            b.id,
            b.item_name,
            {
              quantity: String(b.qty || 1),
              status: { to_buy: "לקנות", in_cart: "בעגלה", bought: "נקנה" }[
                b.status
              ],
              note: b.notes || "",
            },
            ["quantity", "note"],
          );
      if (page === 4)
        for (const x of s.tickets)
          add(
            x.id,
            x.title,
            { location: x.location, description: x.description || "" },
            ["location", "description"],
          );
      if (page === 5)
        for (const c of s.checklist_templates)
          add(
            c.id,
            c.title,
            { steps: c.items.join("\n") },
            ["steps"],
            c.checklist_folder_id,
          );
      if (page === 6)
        for (const v of s.suppliers)
          add(
            v.id,
            v.name,
            { phone: v.phone || "", category: v.category || "" },
            ["phone", "category"],
          );
      if (page === 7)
        for (const x of s.audit_logs)
          add(x.id, x.action, {
            date: new Date(x.created_at!).toLocaleString("he-IL"),
          });
      if (page === 8)
        for (const n of s.notes) add(n.id, "פתק", { body: n.body }, ["body"]);
      if (page === 9)
        for (const r of report(s, day(-29), day()))
          add(r.p.id, r.p.name, {
            unit: r.p.unit,
            used: String(r.used),
            received: String(r.received),
          });
      return {
        page,
        title: sections[page],
        rows: rows.sort((a, b) => a.path.localeCompare(b.path, "he")),
      };
    }),
  };
}
export async function request(
  token: string,
  op: string,
  extra: Record<string, unknown> = {},
) {
  const response = await fetch(new URL("api/links", location.href), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, op, ...extra }),
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "הנתונים השתנו, יש לנסות שוב"
        : response.status === 404
          ? "הקישור אינו פעיל או ששירות השיתוף לא מחובר"
          : response.status === 403
            ? "אין הרשאה לפעולה"
            : response.status === 400
              ? "ערך לא תקין"
              : "שירות השיתוף אינו זמין",
    );
  return (await response.json()) as {
    version: number;
    data: Snapshot;
    changes: Patch[];
  };
}
const storage = "ops-links-" + (demo ? "demo" : "live");
export function links(): Link[] {
  return JSON.parse(localStorage.getItem(storage) || "[]");
}
function store(items: Link[]) {
  localStorage.setItem(storage, JSON.stringify(items));
}
const published = new Map<string, string>();
async function apply(l: Link, changes: Patch[]) {
  let conflicts = 0;
  await change(
    "products",
    l.token.slice(0, 8),
    "עריכה מקישור",
    (state) => {
      const rows = new Map(
        project(state, l)
          .sections.flatMap((x) => x.rows)
          .map((x) => [x.key, x]),
      );
      for (const { key, field, old, value } of changes) {
        const row = rows.get(key);
        if (!row || !row.allow.includes(field) || row.fields[field] !== old) {
          conflicts++;
          continue;
        }
        const [page, id] = key.split("/");
        if (page === "1") {
          const p = state.products.find((x) => x.id === id)!;
          if (field === "stock") {
            const delta = +(Number(value) - p.current_qty).toFixed(3);
            if (delta)
              movement(state, id, delta, "קישור · " + l.name, "correction");
          } else p.category = value;
          p.updated_at = now();
        }
        if (page === "2") {
          const o = state.orders.find((x) => x.id === id)!;
          o.notes = value;
          o.updated_at = now();
        }
        if (page === "3") {
          const b = state.shopping_list.find((x) => x.id === id)!;
          if (field === "quantity") b.qty = value;
          else b.notes = value;
        }
        if (page === "4") {
          const t = state.tickets.find((x) => x.id === id)!;
          if (field === "location") t.location = value;
          else t.description = value;
          t.updated_at = now();
        }
        if (page === "5")
          state.checklist_templates.find((x) => x.id === id)!.items = value
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
        if (page === "6") {
          const v = state.suppliers.find((x) => x.id === id)!;
          if (field === "phone") v.phone = value;
          else v.category = value;
        }
        if (page === "8") {
          const n = state.notes.find((x) => x.id === id)!;
          n.body = value;
          n.updated_at = now();
        }
      }
    },
    l.name,
  );
  return conflicts;
}
export async function saveLink(l: Link, create = false, manual = false) {
  check(l.name.trim() && l.pages.length, "יש לבחור שם ולפחות דף אחד");
  const { admin, token } = l;
  let version = 0,
    conflicts = 0;
  if (!create) {
    const res = await request(token, "pull", { admin });
    version = res.version;
    const prior = links().find((x) => x.token === token);
    check(prior, "הקישור אינו קיים");
    if (!manual && JSON.stringify(l) !== JSON.stringify(prior)) return 0;
    if (res.changes.length) conflicts = await apply(prior, res.changes);
    else if (
      !manual &&
      published.get(token) === (await read()).audit_logs[0]?.id
    )
      return 0;
  }
  const state = await read(),
    data = project(state, l);
  await request(token, create ? "create" : "publish", { admin, version, data });
  published.set(token, state.audit_logs[0]?.id);
  if (manual || create) store([...links().filter((x) => x.token !== token), l]);
  return conflicts;
}
export async function revoke(l: Link) {
  await request(l.token, "revoke", { admin: l.admin });
  store(links().filter((x) => x.token !== l.token));
}
export const shareURL = (l: Link) =>
  new URL("./#share=" + l.token, location.href).href;
