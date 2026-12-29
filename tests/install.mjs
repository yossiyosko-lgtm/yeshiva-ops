import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4388 } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36",
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(5000);
  await p.route("**/android/release.json", (r) =>
    r.fulfill({ json: { versionCode: 1, sha256: "a".repeat(64) } }),
  );
  await p.goto(server.resolvedUrls.local[0]);
  await p.locator(".installShortcut").click();
  const modal = p.locator(".installGuide[open]");
  assert.ok(
    (await modal.locator("a[download]").getAttribute("href")).endsWith(
      "/android/Yeshiva-Ops.apk",
    ),
  );
  await modal.locator("summary").click();
  assert.ok(await modal.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
  await modal.getByText(/כבר התקנתי/).click();
  await p.reload();
  await p.locator(".metrics").waitFor();
  assert.equal(await p.locator(".installShortcut").count(), 0);
  await p.getByLabel("תפריט", { exact: true }).click();
  await p
    .locator("aside .switch")
    .filter({ hasText: "התקנת האפליקציה" })
    .click();
  await modal.waitFor();
  console.log(
    "PASS Android web install, Samsung guide, hide shortcut and menu access",
  );
} finally {
  await browser.close();
  await server.close();
}
