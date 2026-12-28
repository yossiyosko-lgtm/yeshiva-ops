import { change, check, now } from "../db/localDb";
import type { Tables } from "../types/database";
import { amount } from "./ops";
import { decimal, sizes } from "./quick";
export type Product = Tables["products"];
export type Pack = NonNullable<Product["carton_sizes"]>[number];
export const units = [
  "ק״ג",
  "גרם",
  "מ״ג",
  "ליטר",
  "מ״ל",
  "מטר",
  "ס״מ",
  "מ״מ",
  "יחידה",
];
const table: Record<string, [string, number]> = {
  קג: ["mass", 1000000],
  קילו: ["mass", 1000000],
  קילוגרם: ["mass", 1000000],
  kg: ["mass", 1000000],
  גרם: ["mass", 1000],
  גר: ["mass", 1000],
  ג: ["mass", 1000],
  g: ["mass", 1000],
  מג: ["mass", 1],
  mg: ["mass", 1],
  ליטר: ["volume", 1000],
  ליטרים: ["volume", 1000],
  ל: ["volume", 1000],
  l: ["volume", 1000],
  מל: ["volume", 1],
  מיליליטר: ["volume", 1],
  ml: ["volume", 1],
  מטר: ["length", 1000],
  מ: ["length", 1000],
  m: ["length", 1000],
  סמ: ["length", 10],
  cm: ["length", 10],
  ממ: ["length", 1],
  mm: ["length", 1],
};
function measure(unit: string) {
  const k = unit.toLowerCase().replace(/[\s"'״׳.]/g, "");
  return Object.hasOwn(table, k) ? table[k] : undefined;
}
export const packs = (v: Pack) => (typeof v === "number" ? v : v.packs);
export const code = (v: Pack) =>
  typeof v === "number"
    ? String(v)
    : JSON.stringify([v.packs, v.content, v.unit]);
export const caption = (v: Pack) =>
  typeof v === "number"
    ? v + " בקרטון"
    : v.packs + " × " + v.content + " " + v.unit;
export function factor(v: Pack, base: string) {
  if (typeof v === "number") return 1;
  const from = measure(v.unit),
    to = measure(base);
  if (to) {
    check(
      from && from[0] === to[0],
      "יחידת התכולה חייבת להתאים ליחידת המלאי (" + base + ")",
    );
    return (v.content * from[1]) / to[1];
  }
  if (
    v.unit === base ||
    (["יחידה", "יחידות", "יח׳"].includes(base) &&
      ["יחידה", "יחידות"].includes(v.unit))
  )
    return v.content;
  return 1;
}
export function makePack(
  size: number,
  content: string,
  unit: string,
  base: string,
): Pack {
  check(
    Number.isInteger(amount(size, true)),
    "מספר החבילות בקרטון חייב להיות שלם וחיובי",
  );
  if (!content && !unit) return size;
  check(content && unit, "יש לציין תכולה ויחידת מידה לכל חבילה");
  const pack = {
    packs: size,
    content: amount(decimal(content), true),
    unit: unit.trim(),
  };
  check(pack.unit.length > 0 && pack.unit.length <= 30, "יחידת מידה לא תקינה");
  factor(pack, base);
  return pack;
}
export function definitions(data: FormData, base: string) {
  const weights = data.getAll("packContent"),
    labels = data.getAll("packUnit");
  const list = data.getAll("cartons").flatMap((entry, i) => {
    const text = String(entry).trim(),
      weight = String(weights[i] ?? "").trim(),
      unit = String(labels[i] ?? "").trim();
    if (!text && !weight && !unit) return [];
    check(text && /^[0-9,;،\s]+$/.test(text), "יש לציין כמה חבילות יש בקרטון");
    const nums = sizes(text);
    check(nums.length > 0, "חסר מספר חבילות בקרטון");
    return nums.map((n) => makePack(n, weight, unit, base));
  });
  check(new Set(list.map(code)).size === list.length, "גודל קרטון כפול");
  return list;
}
export function converted(
  pack: Pack,
  boxes: string,
  singles: string,
  base: string,
) {
  check(
    /^\d+$/.test(boxes || "0") && /^\d+$/.test(singles || "0"),
    "הזינו קרטונים וחבילות שלמים",
  );
  const count = amount(Number(boxes) * packs(pack) + Number(singles));
  const qty = count * factor(pack, base);
  check(
    Math.abs(qty - Number(qty.toFixed(3))) < 1e-8,
    "התוצאה קטנה מדי לדיוק המלאי. בחרו יחידת מלאי קטנה יותר",
  );
  const total = amount(+qty.toFixed(3));
  const physical =
    typeof pack === "number"
      ? ""
      : +(count * pack.content).toFixed(3) + " " + pack.unit;
  return { count, total, physical };
}
export function preferred(product: Product) {
  const key = localStorage.getItem("carton:" + product.id);
  return [...(product.carton_sizes ?? [])].sort(
    (a, b) => Number(code(b) === key) - Number(code(a) === key),
  );
}
export function remember(product: Product, pack: Pack) {
  localStorage.setItem("carton:" + product.id, code(pack));
}
export async function addPack(product: Product, pack: Pack) {
  await change(
    "products",
    product.id,
    "הוספת גודל קרטון",
    (s) => {
      const p = s.products.find((x) => x.id === product.id);
      check(p && p.unit === product.unit, "פרטי המוצר השתנו. יש לפתוח מחדש");
      check(
        !p.carton_sizes?.some((v) => code(v) === code(pack)),
        "גודל זה כבר קיים",
      );
      p.carton_sizes = [...(p.carton_sizes || []), pack];
      p.updated_at = now();
    },
    product.name + " · " + caption(pack),
  );
}
export async function replacePacks(product: Product, list: Pack[]) {
  await change(
    "products",
    product.id,
    "עריכת קרטונים",
    (s) => {
      const p = s.products.find((x) => x.id === product.id);
      check(
        p &&
          p.unit === product.unit &&
          JSON.stringify(p.carton_sizes) ===
            JSON.stringify(product.carton_sizes),
        "פרטי המוצר השתנו. יש לפתוח מחדש",
      );
      p.carton_sizes = list;
      p.updated_at = now();
    },
    product.name,
  );
}
