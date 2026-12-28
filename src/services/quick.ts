import { check } from "../db/localDb";
import { amount } from "./ops";
import type { Tables } from "../types/database";
export function sizes(raw: string) {
  const values = raw
    .trim()
    .split(/[,;،\s]+/)
    .filter(Boolean)
    .map((x) => amount(Number(x), true));
  check(
    values.every(Number.isInteger),
    "גודל קרטון חייב להיות מספר שלם וחיובי",
  );
  return [...new Set(values)];
}
export function calculate(
  boxes: { size: number; qty: number }[],
  loose: number,
) {
  let total = amount(loose);
  for (const { size, qty } of boxes) {
    check(
      Number.isInteger(size) && size > 0 && Number.isInteger(qty) && qty >= 0,
      "נדרשים גדלים חיוביים וקרטונים שלמים",
    );
    total += size * qty;
  }
  return amount(+total.toFixed(3));
}
export function suggest(raw: string, products: Tables["products"][]) {
  const text = raw.trim().split("\n")[0].trim();
  const issue =
    /נזיל|שבור|נשבר|מקולקל|תקלה|לתקן|לא עובד|סתימה|דולף|שרוף|רטיבות|לתחזוקה/.test(
      text,
    );
  const where = text.match(
    /(?:^|\s)ב(מטבח|חצר|פנימייה|בית המדרש|מחסן|חדר (?:האוכל|\d+)|שירותים|משרד)(?=\s|[.,!?]|$)/,
  )?.[1];
  const located = products
    .filter((p) => text.toLowerCase().includes(p.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
  const pack = text.match(/(?:^|\s)(\d+)\s*(?:יחידות\s*)?(?:בקרטון|לקרטון)/);
  const cleaned = text
    .replace(pack?.[0] || "", "")
    .replace(
      /^(?:צריך |נא |יש )?(?:לקנות|להזמין|להוסיף|חסר|חסרים|נגמר|מוצר חדש|קניות|מוצר)[:\s]+/,
      "",
    )
    .trim();
  const qty = cleaned.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  return {
    pack: pack?.[1],
    issue,
    where,
    located,
    text,
    name: qty?.[2] || cleaned || text,
    qty: qty?.[1] || "1",
  };
}

export function decimal(text: string) {
  check(
    /^[0-9]+([.,][0-9]{1,3})?$/.test(text),
    "יש להזין מספר תקין עד שלוש ספרות אחרי הנקודה",
  );
  return amount(Number(text.replace(",", ".")));
}
