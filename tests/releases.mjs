import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const legacy = "../../work/upgrade-check/legacy";
const dist = process.env.OPS_QA_DIST || "dist";
const build = readFileSync(dist + "/index.html", "utf8").match(
  /name="ops-release" content="(\d+)"/,
)[1];
let version = existsSync(legacy + "/sw.js") ? "legacy" : "1";
const server = createServer((req, res) => {
  const path =
    new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  if (!/^(assets\/[\w.-]+|index\.html|sw\.js)$/.test(path)) {
    res.writeHead(404);
    return res.end();
  }
  const file = (version === "legacy" ? legacy : dist) + "/" + path;
  if (!existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  const type = path.endsWith(".js")
    ? "application/javascript"
    : path.endsWith(".css")
      ? "text/css"
      : path.endsWith("woff2")
        ? "font/woff2"
        : "text/html";
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
  if (version !== "legacy" && ["index.html", "sw.js"].includes(path))
    return res.end(readFileSync(file, "utf8").replaceAll(build, version));
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/";
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext();
  const a = await ctx.newPage(),
    b = await ctx.newPage();
  async function ready(p) {
    await p.locator(".metrics").waitFor({ timeout: 10000 });
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  }
  async function verify(p, v) {
    await p
      .locator('meta[name="ops-release"][content="' + v + '"]')
      .waitFor({ state: "attached", timeout: 10000 });
    await ready(p);
  }
  await a.goto(url);
  await ready(a);
  await b.goto(url);
  await ready(b);
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click(a, "הוספה לקניות");
  await a.fill("[name=name]", "בדיקת שדרוג");
  await click(a, "שמירה");
  await a.locator("dialog").waitFor({ state: "hidden" });
  if (version === "legacy") {
    version = "1";
    await a.reload();
    await Promise.all([verify(a, "1"), verify(b, "1")]);
    console.log("Legacy tabs upgraded on first navigation");
  }
  await click(b, "פתק מהיר");
  await b.locator(".paper textarea").fill("טיוטה שטרם נשמרה");
  version = "2";
  await a.bringToFront();
  await a.evaluate(() => window.dispatchEvent(new Event("focus")));
  await verify(a, "2");
  await b.locator("#release-notice").waitFor({ timeout: 8000 });
  await b.bringToFront();
  assert.equal(
    await b.locator(".paper textarea").inputValue(),
    "טיוטה שטרם נשמרה",
  );
  await click(b, "שמירת פתק");
  await verify(b, "2");
  assert.equal((await a.evaluate(() => caches.keys())).length, 1);
  await ctx.setOffline(true);
  await b.reload();
  await verify(b, "2");
  await click(b, "פתק מהיר");
  await b
    .locator(".noteContent")
    .filter({ hasText: "טיוטה שטרם נשמרה" })
    .waitFor();
  await click(a, "רשימת קניות");
  await a
    .getByText(/בדיקת שדרוג/)
    .first()
    .waitFor();
  console.log(
    "PASS two tabs, draft protection, single cache, offline restart, retained records",
  );
} finally {
  await browser?.close();
  server.close();
}
