import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4295 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto(server.resolvedUrls.local[0]);
  await click("פתק מהיר");
  await p.locator(".paper textarea").fill("מוצר חדש סוכר 24 יחידות בקרטון");
  await p.locator(".suggest button").filter({ hasText: "יצירת מוצר" }).click();
  assert.equal(await p.inputValue("[name=cartons]"), "24");
  await p.fill("[name=category]", "מזון");
  await click("שמירה");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("מלאי");
  const product = p.locator(".productrow").filter({ hasText: "סוכר" });
  await product.locator(".dots").click();
  await click("הזמנה");
  await p.selectOption("[name=supplier]", { index: 1 });
  await click("קרטונים");
  await click("הוספת קרטון 24");
  await click("הוספת קרטון 24");
  await click("הצבת הכמות");
  assert.equal(await p.inputValue("[name=q1]"), "48");
  await click("שמירה");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("הזמנות");
  const order = p.locator(".cards article").filter({ hasText: "סוכר" });
  await order.getByRole("button", { name: "קליטת סחורה" }).click();
  await p.locator("dialog .haspacks > b").filter({ hasText: "סוכר" }).waitFor();
  await p.waitForTimeout(450);
  await p.screenshot({ path: "../../work/receipt-label.png" });
  await click("קרטונים");
  await click("הוספת קרטון 24");
  await click("הצבת הכמות");
  await click("אישור קליטה");
  await order.getByText(/התקבלו 24 מתוך 48/).waitFor();
  await click("מלאי");
  assert.equal(await product.locator("strong").innerText(), "24");
  await p
    .locator(".undoNotice")
    .filter({ hasText: "קליטה ודירוג" })
    .getByRole("button", { name: "ביטול", exact: true })
    .click();
  await product.locator("strong").filter({ hasText: "0" }).waitFor();
  console.log(
    "PASS product from note, ordering by carton, partial receiving, instant rollback",
  );
} finally {
  await browser?.close();
  await server.close();
}
