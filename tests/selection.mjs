import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4360 } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage({
    viewport: { width: 1400, height: 950 },
    hasTouch: true,
  });
  const cdp = await p.context().newCDPSession(p);
  p.setDefaultTimeout(5000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(server.resolvedUrls.local[0]);
  await click("רשימת קניות");
  for (const [name, qty] of [
    ["דוגמה מלח", "2"],
    ["דוגמה פלפל", "3"],
    ["דוגמה סוכר", "4"],
  ]) {
    await click("הוספת פריט");
    await p.fill("[name=name]", name);
    await p.fill("[name=qty]", qty);
    await click("שמירה");
    await p.locator("dialog").waitFor({ state: "hidden" });
  }
  await p.getByPlaceholder("חיפוש…", { exact: true }).fill("דוגמה");
  const cards = p.locator(".cards article:visible");
  await cards.nth(2).waitFor();
  await p.waitForTimeout(500);
  const first = await cards.first().boundingBox(),
    last = await cards.nth(2).boundingBox();
  await p.mouse.move(first.x + first.width - 20, first.y + 18);
  await p.mouse.down();
  await p.mouse.move(last.x + 30, last.y + 65, { steps: 16 });
  await p.mouse.up();
  assert.equal(await p.locator(".batchpicked").count(), 3);
  await click("ניקוי בחירה");
  await p.setViewportSize({ width: 390, height: 844 });
  await p
    .locator(".undoNotice")
    .last()
    .waitFor({ state: "hidden", timeout: 10000 });
  const r = await cards.first().locator("h2").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: r.x + 10, y: r.y + 8 }],
  });
  await p.waitForTimeout(620);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await p.locator(".batchbar").waitFor();
  assert.equal(await p.locator(".batchpicked").count(), 1);
  await cards.nth(1).locator("h2").tap();
  assert.equal(await p.locator(".batchpicked").count(), 2);
  await click("בחירת הכול");
  await p.screenshot({ path: "../../work/multiple.png" });
  await click("המרה להזמנה אחת");
  const fields = p.locator("dialog fieldset");
  assert.equal(await fields.count(), 3);
  for (const field of await fields.all()) {
    const name = await field.locator("legend").innerText();
    assert.equal(
      await field.locator("input[name^=q]").inputValue(),
      name.includes("מלח") ? "2" : name.includes("פלפל") ? "3" : "4",
    );
  }
  await fields.filter({ hasText: "סוכר" }).getByText("הסרה").click();
  await p.selectOption("[name=supplier]", { index: 1 });
  await click("שמירה");
  await p.locator("dialog").waitFor({ state: "hidden" });
  // Dexie's live query can refresh after the editor closes.
  await cards.nth(1).waitFor({ state: "detached" });
  assert.equal(await cards.count(), 1);
  assert.match(await cards.first().innerText(), /סוכר/);
  await click("הזמנות");
  const order = cards.filter({ hasText: "דוגמה מלח" });
  await order.filter({ hasText: "פלפל" }).waitFor();
  await order.getByText("קליטת סחורה").click();
  assert.equal(await p.locator("dialog .plainqty").count(), 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS rectangle, mobile hold & tap, 3 shopping rows, retained removed item, one multi-line order",
  );
} finally {
  await browser.close();
  await server.close();
}
