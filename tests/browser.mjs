import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4289 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1380, height: 940 },
  });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on("requestfailed", (r) => console.log(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (["warning", "error"].includes(e.type())) errors.push(e.text());
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".metrics").waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.screenshot({ path: "../../work/desktop.png", fullPage: true });
  await click("רישום פחת");
  await page.locator("[name=product]").selectOption({ index: 1 });
  await page.fill("[name=qty]", "1");
  await click("שמירה");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("יומן פעולות");
  await click("שחזור");
  await click("אישור");
  await page.getByText("בוטל", { exact: true }).waitFor();
  await click("מבט על");
  await click("קליטת סחורה");
  await page.locator("dialog select").first().selectOption({ index: 1 });
  await page.locator("dialog input[inputmode=decimal]").first().fill("2");
  await click("אישור קליטה");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("הזמנות");
  await page
    .locator("article em")
    .filter({ hasText: "התקבל חלקית" })
    .first()
    .waitFor();
  await click("מבט על");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page.screenshot({ path: "../../work/mobile.png" });
  await click("הוספה לקניות");
  await page.fill("[name=name]", "פריט בדיקה");
  await click("שמירה");
  await page.locator("dialog").waitFor({ state: "hidden" });
  console.log(
    await page.evaluate(async () => [
      !!navigator.serviceWorker.controller,
      await caches.keys(),
    ]),
  );
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForTimeout(500);
  console.log(errors, (await page.locator("body").innerText()).slice(0, 130));
  await page.locator(".metrics").waitFor();
  for (let i = 0; i < 8; i++) {
    await click("עוד");
    await page.locator("nav button").nth(i).click();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + i,
    );
    if (i === 3)
      await page
        .getByText(/פריט בדיקה/)
        .first()
        .waitFor();
    if (i === 5) {
      await click("התחלת בדיקה");
      await page.locator(".task input").first().click();
      await page.locator(".task input:checked").first().waitFor();
      await click("פתח תקלה מסעיף זה");
      await page.fill("[name=location]", "בדיקה");
      await click("שמירה");
      await page.locator("dialog").waitFor({ state: "hidden" });
    }
  }
  await click("עוד");
  await click("מעבר לנתוני הישיבה");
  await page.locator(".metrics").waitFor();
  assert.equal(await page.locator(".metrics strong").first().innerText(), "0");
  await click("עוד");
  await click("ספקים וצוות");
  await click("איש קשר חדש");
  await page.fill("[name=name]", "ספק ניסיון");
  await click("שמירה");
  await page.getByRole("heading", { name: "ספק ניסיון" }).waitFor();
  await click("מלאי");
  await click("מוצר חדש");
  await page.fill("[name=name]", "מוצר ניסיון");
  await page.fill("[name=category]", "בדיקה");
  await page.fill("[name=qty]", "75");
  await click("שמירה");
  await page.getByText("מוצר ניסיון", { exact: true }).waitFor();
  await page.locator(".productrow").first().click({ button: "right" });
  await click("הזמנה");
  await page.locator("[name=supplier]").selectOption({ index: 1 });
  await click("פריט נוסף");
  await page.fill("dialog [name^=name]", "חד פעמי");
  await page.check("[name=draft]");
  await click("שמירה");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("הזמנות");
  await click("סימון כהוזמן");
  await click("קליטת סחורה");
  await click("4 כוכבים");
  await click("אישור קליטה");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("מלאי");
  await page
    .locator("article strong")
    .getByText("76", { exact: true })
    .or(page.locator("article strong").filter({ hasText: "76" }))
    .first()
    .waitFor();
  for (const name of ["מטבח", "מדף"]) {
    await click("תיקייה חדשה");
    await page.fill("[name=name]", name);
    await click("שמירת תיקייה");
    await page.locator(".foldergrid button").filter({ hasText: name }).click();
  }
  await click("כל המלאי");
  await page.locator(".productrow input").first().check();
  await click("העברה לתיקייה");
  await click("מטבח / מדף");
  await page.locator(".productrow").waitFor({ state: "hidden" });
  await page.locator(".foldergrid button").filter({ hasText: "מטבח" }).click();
  assert.equal(await page.locator(".productrow").count(), 0);
  await click("בדוק תיקייה זאת");
  await page.locator(".countrow input").fill("72");
  await page.locator(".countrow .primary").click();
  await page.getByText(/נספרו 72/).waitFor();
  await page.reload();
  await click("מלאי");
  await page.locator(".invbar button").filter({ hasText: "ספירות" }).click();
  await page.locator(".inventory .row").first().click();
  await page.getByText(/נספרו 72/).waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "../../work/count.png" });
  await click("סיום ועדכון מלאי");
  await click("אישור");
  await page.getByText("המלאי עודכן", { exact: true }).waitFor();
  await click("חזרה למלאי");
  await page
    .locator(".foldergrid .enterdir")
    .filter({ hasText: "מטבח" })
    .click();
  await page
    .locator(".foldergrid .enterdir")
    .filter({ hasText: "מדף" })
    .click();
  await page.locator(".productrow strong").filter({ hasText: "72" }).waitFor();
  await click("עוד");
  await click("מעבר להדגמה");
  await page.locator(".metrics").waitFor();
  await page.getByText("הדגמה", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop, mobile, 8 routes, offline persistence, undo, receiving, checklist ticket. No console warnings/errors.",
  );
} finally {
  await browser?.close();
  await server.close();
}
