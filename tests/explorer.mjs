import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4292 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1320, height: 900 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  page.setDefaultTimeout(4000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const dir = (name) =>
    page.locator(".enterdir").filter({ hasText: name }).first();
  const add = async (name) => {
    await click("תיקייה חדשה");
    await page.fill("[name=name]", name);
    await click("שמירת תיקייה");
    await dir(name).waitFor();
  };
  const row = page.locator(".productrow").first();
  const shot = async (name) => {
    await page.waitForTimeout(380);
    await page.screenshot({ path: "../../work/" + name + ".png" });
  };
  await page.goto(server.resolvedUrls.local[0]);
  await click("מלאי");
  await add("מזווה");
  await add("מטבח");
  await add("ציוד ניקיון");
  await row.locator(".filename").click({ button: "right" });
  await page.locator(".context").waitFor();
  await shot("context");
  await page.keyboard.press("Escape");
  await row
    .locator(".filename")
    .dragTo(dir("מטבח"), { targetPosition: { x: 35, y: 20 } });
  await page.waitForFunction(
    () => document.querySelectorAll(".productrow").length === 5,
  );
  await dir("מזווה").dragTo(dir("מטבח"));
  await dir("מזווה").waitFor({ state: "hidden" });
  await dir("מטבח").click();
  await dir("מזווה").waitFor();
  assert.equal(await page.locator(".productrow").count(), 1);
  await row.locator(".filename").dragTo(dir("מזווה"));
  await row.waitFor({ state: "hidden" });
  await dir("מזווה").click();
  await row.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  async function center(loc) {
    const b = await loc.boundingBox();
    return {
      x: Math.round(b.x + b.width / 2),
      y: Math.round(b.y + b.height / 2),
    };
  }
  const touch = (type, pt) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pt ? [pt] : [] });
  async function long(loc, to) {
    const p = await center(loc);
    await touch("touchStart", p);
    await page.waitForTimeout(565);
    if (to) {
      const end = await center(to);
      for (let i = 1; i <= 8; i++) {
        await touch("touchMove", {
          x: p.x + ((end.x - p.x) * i) / 8,
          y: p.y + ((end.y - p.y) * i) / 8,
        });
        await page.waitForTimeout(25);
      }
    }
    await touch("touchEnd");
  }
  await long(row.locator(".filename"));
  await page.locator(".context").waitFor();
  await shot("held");
  await page.keyboard.press("Escape");
  await long(row.locator(".filename"), page.locator(".crumbs button").first());
  await row.waitFor({ state: "hidden" });
  await click("תיקייה אחת למעלה");
  await long(dir("מזווה"), page.locator(".crumbs button").first());
  await dir("מזווה").waitFor({ state: "hidden" });
  await click("כל המלאי");
  await dir("מזווה").waitFor();
  assert.equal(await page.locator(".productrow").count(), 6);
  await page.locator(".toast").waitFor({ state: "hidden" });
  await shot("files");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(350);
  await long(row.locator(".filename"), dir("ציוד ניקיון"));
  await page.waitForFunction(
    () => document.querySelectorAll(".productrow").length === 5,
  );
  await dir("ציוד ניקיון").click();
  await row.waitFor();
  await row.locator(".dots").click();
  await click("העברה רמה אחת למעלה");
  await row.waitFor({ state: "hidden" });
  await click("כל המלאי");
  await page.setViewportSize({ width: 1320, height: 900 });
  await page.locator(".toast").waitFor({ state: "hidden" });
  await shot("explorer");
  assert.deepEqual(errors, []);
  console.log(
    "PASS mouse and long-press touch menu, products and folders, drag up two levels, move up, navigation",
  );
} finally {
  await browser?.close();
  await server.close();
}
