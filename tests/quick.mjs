import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4293 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) errors.push(m.text());
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const label = (name) => p.getByLabel(name, { exact: true });
  p.setDefaultTimeout(6000);
  await p.goto(server.resolvedUrls.local[0]);
  await click("פתק מהיר");
  const note = p.locator(".paper textarea");
  await note.fill("לדבר עם תנובה על סכום המינימום");
  await click("יצירת ספק · תנובה והגדרת מינימום הזמנה");
  assert.equal(await p.inputValue("[name=name]"), "תנובה");
  await click("שמירה");
  await click("שמירת פתק");
  await p.locator(".cards .minlink").first().click();
  assert.equal(await p.locator("[name=agent_name]").count(), 0);
  await p.fill("[name=minimum_order]", "420");
  await click("שמירה");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1360, height: 900 });
  await click("ספקים וצוות");
  const card = p.locator(".cards article:visible").filter({ hasText: "תנובה" });
  await card.getByText("עריכת סוכן").click();
  assert.equal(await p.locator("[name=minimum_order]").count(), 0);
  await p.fill("[name=agent_name]", "אבי");
  await p.fill("[name=agent_phone]", "0500000000");
  await click("שמירה");
  await card.getByText(/אבי/).waitFor();
  await card.getByText(/420/).waitFor();
  await card.getByText("עריכת מינימום").click();
  await p.fill("[name=minimum_order]", "500");
  await click("שמירה");
  await card.getByText(/500/).waitFor();
  await card.locator('a[href="tel:0500000000"]').waitFor();
  await click("יומן פעולות");
  await p.locator(".logline summary").first().click();
  await p
    .locator(".logline li")
    .first()
    .getByText(/420.*500/)
    .waitFor();
  await p
    .locator(".undoNotice")
    .last()
    .waitFor({ state: "hidden", timeout: 10000 });
  await p.screenshot({ path: "../../work/journal.png" });
  await click("פתקים");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".paper textarea").fill("לקנות 6 בקבוקי שמן");
  await p.locator(".suggest button").filter({ hasText: "לקניות" }).click();
  assert.equal(await p.inputValue("[name=qty]"), "6");
  assert.equal(await p.inputValue("[name=name]"), "בקבוקי שמן");
  await click("סגירה");
  await click("שרטוט");
  const canvas = p.locator("canvas"),
    r = await canvas.boundingBox();
  await p.mouse.move(r.x + 40, r.y + 45);
  await p.mouse.down();
  await p.mouse.move(r.x + 90, r.y + 90, { steps: 12 });
  await p.mouse.move(r.x + 190, r.y + 20, { steps: 12 });
  await p.mouse.up();
  await click("שמירת פתק");
  await p.locator(".noteContent img").waitFor();
  await p
    .locator(".undoNotice")
    .filter({ hasText: "פתק" })
    .getByRole("button", { name: "ביטול", exact: true })
    .click();
  await p.locator(".noteContent img").waitFor({ state: "hidden" });
  await click("החזרה");
  await p.locator(".noteContent img").waitFor();
  await p.reload();
  await click("פתק מהיר");
  await p.locator(".noteContent img").waitFor();
  await p.locator(".paper textarea").fill("נזילה במטבח");
  await click("פתיחת תקלה");
  assert.equal(await p.inputValue("[name=location]"), "מטבח");
  await click("סגירה");
  await click("מלאי");
  await click("מוצר חדש");
  const focused = () =>
    p.evaluate(() => document.activeElement.getAttribute("name"));
  assert.equal(await focused(), "name");
  await p.keyboard.press("ArrowDown");
  assert.equal(await focused(), "folder");
  await p.keyboard.press("ArrowDown");
  assert.equal(await focused(), "category");
  await p.keyboard.press("ArrowUp");
  assert.equal(await focused(), "folder");
  await p.fill("[name=name]", "אבוקדו");
  await p.fill("[name=category]", "מזון");
  await click("עריכת קרטונים");
  await p.fill(".packdialog [name=cartons]", "6,12,24");
  await click("שמירת גדלים");
  await click("שמירה");
  const row = p.locator(".productrow").filter({ hasText: "אבוקדו" });
  await row.locator(".qty").click();
  await click("קרטונים");
  await label("קרטונים של 6").fill("1");
  await label("קרטונים של 12").fill("2");
  await label("יחידות בודדות").fill("3");
  await p
    .locator(".calc strong")
    .getByText("33")
    .or(p.locator(".calc strong").filter({ hasText: "33" }))
    .first()
    .waitFor();
  await p.screenshot({ path: "../../work/cartons.png" });
  await click("הצבת הכמות");
  assert.equal(await p.inputValue("[name=qty]"), "33");
  await click("שמירה");
  await row.locator("strong").filter({ hasText: "33" }).waitFor();
  await click("בדוק תיקייה זאת");
  const line = p.locator(".countrow").filter({ hasText: "אבוקדו" });
  await line.waitFor();
  const focusedRow = () => p.locator(".countrow:focus-within").innerText();
  const first = await focusedRow();
  await p.keyboard.press("ArrowDown");
  assert.notEqual(await focusedRow(), first);
  await p.keyboard.press("ArrowUp");
  assert.equal(await focusedRow(), first);
  await line.locator(".boxcalc").click();
  assert.equal(
    await p.locator(".boxline input").first().getAttribute("aria-label"),
    "קרטונים של 12",
  );
  await label("קרטונים של 24").fill("2");
  await click("הצבת הכמות");
  await click("שמירת כמות אבוקדו");
  await line.getByText(/נספרו 48/).waitFor();
  await click("עריכת ספירה אבוקדו");
  await label("ספירה אבוקדו").fill("44");
  await click("שמירת כמות אבוקדו");
  await line.getByText(/נספרו 44/).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS notes, sketch, suggestions, undo/redo, carton quantities, last size, stock count",
  );
} finally {
  await browser?.close();
  await server.close();
}
