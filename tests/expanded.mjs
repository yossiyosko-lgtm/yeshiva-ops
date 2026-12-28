import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4324 } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({ viewport: { width: 1400, height: 950 } });
p.setDefaultTimeout(5500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const quick = async (name) => {
  await p.locator(".quickadd [name=name]").fill(name);
  await click("שמירה ובחירה");
  await p.locator(".quickadd").waitFor({ state: "hidden" });
};
try {
  await p.goto(server.resolvedUrls.local[0]);
  await click("מלאי");
  await click("מוצר חדש");
  await p.fill("[name=name]", "חדש");
  await p.fill("[name=category]", "מאפים");
  await p.selectOption("[name=pref]", "+");
  await quick("ספק לדוגמה");
  await p
    .locator("[name=pref] option:checked")
    .filter({ hasText: "ספק לדוגמה" })
    .waitFor({ state: "attached" });
  assert.equal(await p.inputValue("[name=name]"), "חדש");
  await click("שמירה");
  await p.waitForTimeout(400);
  await p
    .locator(".productrow")
    .nth(1)
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await p.waitForTimeout(400);
  const one = await p.locator(".productrow").first().boundingBox(),
    two = await p.locator(".productrow").nth(1).boundingBox();
  await p.mouse.move(one.x - 5, one.y + 12);
  await p.mouse.down();
  await p.mouse.move(two.x + 120, two.y + 25, { steps: 12 });
  await p.mouse.up();
  assert.equal(await p.locator(".picked").count(), 2);
  await click("ניקוי בחירה");
  await click("קטגוריות");
  await p.locator(".catname").filter({ hasText: "מאפים" }).waitFor();
  await p.locator(".productrow input").nth(0).check();
  await p.locator(".productrow input").nth(1).check();
  await click("עריכה משותפת");
  await p
    .locator(".bulkfield")
    .filter({ hasText: "קטגוריה" })
    .locator("input")
    .first()
    .check();
  await p.fill(".bulk [name=category]", "מיוחד");
  await click("שמירה לכל המוצרים (2)");
  await p.locator(".catname").filter({ hasText: "מיוחד" }).waitFor();
  await click("ספקים וצוות");
  await p
    .locator("article")
    .filter({ hasText: "ספק לדוגמה" })
    .locator(".supplierproducts")
    .click();
  await click("ביטול");
  await click("רשימות בדיקה");
  await click("תיקייה חדשה");
  await quick("שיחות");
  await p.locator(".enterdir").filter({ hasText: "שיחות" }).click();
  await click("תיקייה חדשה");
  await quick("היכרות");
  await p.locator(".enterdir").filter({ hasText: "היכרות" }).click();
  await click("תבנית חדשה");
  await p.fill("[name=title]", "שיחת היכרות");
  await p.fill("[name=items]", "מה שמך?\nמה תרצה ללמוד?");
  await click("שמירה");
  await click("התחלת בדיקה");
  await p.locator(".checkrun textarea").first().fill("משה");
  await p.locator(".checkrun textarea").first().blur();
  await p.waitForTimeout(450);
  await click("התחלת בדיקה");
  await p.locator(".checkrun").nth(1).waitFor();
  assert.equal(await p.locator(".checkrun textarea").first().inputValue(), "");
  assert.equal(
    await p.locator(".checkrun textarea").nth(2).inputValue(),
    "משה",
  );
  await p.locator(".crumbs button").filter({ hasText: "שיחות" }).click();
  assert.equal(await p.locator(".checkrun").count(), 0);
  await click("בדוק תיקייה זאת");
  await p.locator(".checkrun").filter({ hasText: "בדיקה משולבת" }).waitFor();
  assert.equal(await p.locator(".task").count(), 2);
  await p
    .locator(".undoNotice")
    .last()
    .waitFor({ state: "hidden", timeout: 11000 });
  await p.screenshot({ path: "../../work/checks.png" });
  await click("סטטיסטיקה");
  await click("טווח תאריכים");
  assert.equal(await p.locator("input[type=date]").count(), 2);
  await click("יומיים");
  await p.locator(".statrow summary").first().click();
  await p
    .locator(".undoNotice")
    .last()
    .waitFor({ state: "hidden", timeout: 11000 });
  await p.screenshot({ path: "../../work/stats.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await click("טווח תאריכים");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS supplier quick create, categories, bulk, supplier scope, checklist folders and separate answers, desktop/mobile statistics",
  );
} finally {
  await browser.close();
  await server.close();
}
