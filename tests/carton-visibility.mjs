import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4297 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (["warning", "error"].includes(e.type())) errors.push(e.text());
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  async function wheel(input, value) {
    await input.fill(value);
    await input.hover();
    await p.mouse.wheel(0, 140);
    await input.press("ArrowUp");
    await input.press("ArrowDown");
    assert.equal(await input.inputValue(), value);
    assert.equal(await p.locator("input[type=number]").count(), 0);
  }
  await p.goto(server.resolvedUrls.local[0]);
  await click("קליטת סחורה");
  await p.locator("dialog select").first().selectOption({ index: 1 });
  const qty = p
    .locator("dialog section input[name][inputmode=decimal]")
    .first();
  const cost = p.locator("[name=total]");
  await wheel(qty, "5");
  await wheel(cost, "12.50");
  await click("קרטונים");
  await wheel(p.getByLabel("חבילות בקרטון", { exact: true }), "4");
  await click("שמירת גודל");
  await wheel(p.getByLabel("קרטונים של 4"), "2");
  await p.getByLabel("יחידות בודדות").fill("1,5");
  await click("הצבת הכמות");
  assert.equal(await qty.inputValue(), "9.5");
  await p.screenshot({ path: "../../work/receive-box.png" });
  await click("סגירה");
  await click("מלאי");
  await click("בדוק תיקייה זאת");
  await p.locator(".countrow").first().waitFor();
  assert.equal(await p.locator(".countrow .boxcalc").count(), 6);
  const line = p.locator(".countrow").filter({ hasText: "סבון ידיים" });
  const input = line.getByLabel("ספירה סבון ידיים", { exact: true });
  await wheel(input, "8");
  await line.locator(".boxcalc").click();
  await p.getByLabel("חבילות בקרטון", { exact: true }).fill("0");
  await click("שמירת גודל");
  await p.locator(".calc [role=alert]").first().waitFor();
  await p.getByLabel("חבילות בקרטון", { exact: true }).fill("12");
  await click("שמירת גודל");
  await p.getByLabel("קרטונים של 12").fill("2");
  await click("הצבת הכמות");
  assert.equal(await input.inputValue(), "24");
  await line.locator(".boxcalc").click();
  await p.getByLabel("קרטונים של 12").waitFor();
  await p.keyboard.press("Escape");
  await input.fill("-1");
  await line.locator(".primary").click();
  assert.equal(await input.isVisible(), true);
  await input.fill("2,5");
  await line.locator(".primary").click();
  await line.getByText(/נספרו 2.5/).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS all demo products, in-place carton setup, quantity and price wheel/arrow safety, decimals and validation",
  );
} finally {
  await browser?.close();
  await server.close();
}
