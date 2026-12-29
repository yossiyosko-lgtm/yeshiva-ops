import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4390 } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".metrics").waitFor();
  const top = () =>
    page
      .locator(".top button.mobile")
      .evaluate((el) => el.getBoundingClientRect().top);
  const original = await top();
  assert.equal(await page.locator("html.ops-android").count(), 0);
  await page.evaluate(() =>
    document.documentElement.classList.add("ops-android"),
  );
  assert.equal(await top(), original + 10);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 32 },
  });
  await page.waitForTimeout(300);
  assert.equal(await top(), original + 42);
  await page.screenshot({ path: "../../work/android-spacing.png" });
  await page.locator(".top button.mobile").click();
  assert.equal(
    await page
      .locator("aside.visible")
      .evaluate((el) => getComputedStyle(el).paddingTop),
    "68px",
  );
  console.log(
    "PASS standard web layout, Android top spacing and simulated 32px display inset",
  );
} finally {
  await browser.close();
  await server.close();
}
