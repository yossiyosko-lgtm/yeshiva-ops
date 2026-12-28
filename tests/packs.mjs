import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4288 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  p.setDefaultTimeout(6000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto(server.resolvedUrls.local[0]);
  await click("מלאי");
  const row = p.locator(".productrow").filter({ hasText: "אורז בסמטי" });
  await row.locator(".dots").click();
  await click("עריכת מוצר");
  await click("עריכת קרטונים");
  for (const [i, w] of ["500", "250", "100", "200", "400", "600"].entries()) {
    if (i) await click("הוספת גודל קרטון");
    const cfg = p.locator(".packedit").nth(i);
    await cfg.locator("[name=cartons]").fill("12");
    await cfg.locator("[name=packContent]").fill(w);
    await cfg.locator("[name=packUnit]").fill("גרם");
  }
  await click("שמירת גדלים");
  await click("שמירה");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("בדוק תיקייה זאת");
  const line = p.locator(".countrow").filter({ hasText: "אורז בסמטי" });
  const fill = async (loc) => {
    await loc.getByRole("textbox", { name: "קרטונים", exact: true }).fill("2");
    await loc.getByLabel("בודדים", { exact: true }).fill("1");
  };
  await line.getByLabel("עריכת קרטונים").click();
  await p.locator(".packdialog [name=cartons]").last().fill("15");
  await p.waitForTimeout(450);
  await p.screenshot({ path: "../../work/pack-editor.png" });
  await click("שמירת גדלים");
  await line.locator(".packrail button").filter({ hasText: "15 ×" }).waitFor();
  await line.getByLabel("שמאלה").click();
  await p.waitForFunction(
    () => document.querySelector(".countrow .packrail").scrollLeft < -40,
  );
  await line.getByLabel("ימינה").click();
  await p.waitForTimeout(400);
  await fill(line);
  assert.equal(await line.getByLabel("ספירה אורז בסמטי").inputValue(), "12.5");
  assert.ok(
    await line
      .locator(".packrail")
      .evaluate((el) => el.scrollWidth > el.clientWidth),
  );
  await line.locator(".packrail button").nth(1).click();
  assert.equal(await line.getByLabel("ספירה אורז בסמטי").inputValue(), "6.25");
  await line.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await p
    .locator(".undoNotice")
    .last()
    .waitFor({ state: "hidden", timeout: 8500 });
  await p.screenshot({ path: "../../work/pack-count.png" });
  await click("שמירת כמות אורז בסמטי");
  await line.getByText(/נספרו 6.25/).waitFor();
  await p.reload();
  await click("הזמנות");
  await p
    .locator(".cards article")
    .filter({ hasText: "אורז בסמטי" })
    .filter({ has: p.getByRole("button", { name: "קליטת סחורה" }) })
    .getByRole("button", { name: "קליטת סחורה" })
    .click();
  const receiv = p.locator("dialog .haspacks");
  assert.match(
    await receiv.locator(".packrail [aria-pressed=true]").innerText(),
    /250/,
  );
  await fill(receiv);
  assert.equal(await receiv.locator("input[name]").inputValue(), "6.25");
  await p.waitForTimeout(400);
  await p.screenshot({ path: "../../work/pack-receipt.png" });
  assert.ok(
    await p
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
  await click("אישור קליטה");
  await click("מלאי");
  await row.locator("strong").filter({ hasText: "18.25" }).waitFor();
  await click("מבט על");
  await click("פתיחת תקלה");
  const areas = await p
    .locator("#campus-areas option")
    .evaluateAll((list) => list.map((o) => o.value));
  assert.ok(
    areas.includes("מחסן מצעים") && areas.every((a) => !/[0-9]/.test(a)),
  );
  await p.fill("[name=location]", "חדר לדוגמה");
  assert.equal(await p.inputValue("[name=location]"), "חדר לדוגמה");
  assert.deepEqual(errors, []);
  console.log(
    "PASS inline cartons and loose packs, equal box sizes with distinct weights, last used after reload, counted 6.25 kg, received 6.25 kg",
  );
} finally {
  await browser?.close();
  await server.close();
}
