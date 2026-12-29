import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4472 } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [360, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: width === 360 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.goto(server.resolvedUrls.local[0]);
    await click("התראות");
    await p.locator(".alerts>button").first().click();
    await p.getByRole("button", { name: "תקלה חדשה", exact: true }).waitFor();
    assert.equal(await p.locator(".building").count(), 0);
    assert.equal(await p.locator(".heading").count(), 1);
    await p.getByLabel("סינון", { exact: true }).selectOption("");
    await click("תקלה חדשה");
    await p.locator("[name=location]").fill("חדר האוכל");
    await p.locator("[name=title]").fill("בדיקת תאורה");
    await click("שמירה");
    await p
      .locator("[data-pick]")
      .filter({ hasText: "בדיקת תאורה" })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      width,
      "alerts, ticket list without map, manual location, saved issue",
    );
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
