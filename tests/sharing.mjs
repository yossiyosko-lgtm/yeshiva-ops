import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.OPS_SHARE_DIR = mkdtempSync(join(tmpdir(), "ops-check-"));
const server = await preview({
  build: { outDir: process.env.OPS_QA_DIST || "dist" },
  preview: { host: "127.0.0.1", port: 4411 },
});
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({ viewport: { width: 1340, height: 920 } });
const g = await browser.newPage({ viewport: { width: 360, height: 800 } });
const errors = [];
for (const x of [p, g]) {
  x.on("pageerror", (e) => errors.push(e.message));
  x.setDefaultTimeout(9500);
}
const click = (name, scope = p) =>
  scope.getByRole("button", { name, exact: true }).first().click();
const shot = async (x, name) => {
  await x.waitForTimeout(450);
  await x.screenshot({ path: "../../work/" + name + ".png" });
};
try {
  await p.goto(url);
  await p.locator(".metrics").waitFor();
  await shot(p, "new-home");
  await click("מלאי");
  await click("תיקייה חדשה");
  await p.fill("[name=name]", "מזווה");
  await click("שמירת תיקייה");
  const dir = p.locator(".enterdir").filter({ hasText: "מזווה" });
  await dir.waitFor();
  await p
    .locator(".productrow")
    .filter({ hasText: "אורז בסמטי" })
    .locator(".filename")
    .dragTo(dir);
  await p
    .locator(".productrow")
    .filter({ hasText: "אורז בסמטי" })
    .waitFor({ state: "hidden" });
  await click("קישורי שיתוף");
  const dlg = p.locator(".sharePanel");
  await click("יצירת קישור", dlg);
  await dlg.getByLabel("שם הקישור").fill("מטבח");
  await dlg.getByLabel("מלאי", { exact: true }).check();
  await dlg.getByLabel("מזווה", { exact: true }).check();
  await dlg.getByLabel("רשימת קניות", { exact: true }).check();
  await shot(p, "share-settings");
  await click("יצירת קישור", dlg);
  const link = await p.getByLabel("כתובת מטבח").inputValue();
  const token = link.split("#share=")[1];
  const post = (data) =>
    g.request.post(new URL("api/links", url).href, {
      data: { token, ...data },
    });
  const view = await (await post({ op: "read" })).json();
  assert.equal(view.data.sections.length, 2);
  assert.equal(view.data.sections[0].rows.length, 1);
  assert.ok(!JSON.stringify(view).includes("שמן קנולה"));
  const row = view.data.sections[0].rows[0];
  const patch = {
    op: "edit",
    key: row.key,
    field: "stock",
    value: "21",
    version: view.version,
  };
  assert.equal((await post(patch)).status(), 403);
  assert.equal((await post({ op: "revoke" })).status(), 403);
  await g.goto(link);
  await g.getByText("אורז בסמטי").waitFor();
  assert.equal(await g.locator("aside").count(), 0);
  await click("עריכת הרשאות", dlg);
  await click("עריכה", dlg);
  await dlg.getByLabel("רשימת קניות", { exact: true }).uncheck();
  await click("שמירת הרשאות", dlg);
  await dlg.getByText("ההרשאות עודכנו באותו קישור").waitFor();
  assert.equal(await p.getByLabel("כתובת מטבח").inputValue(), link);
  await g.getByLabel("עריכת כמות במלאי אורז בסמטי").waitFor();
  assert.equal(await g.getByText("רשימת קניות").count(), 0);
  assert.equal((await post({ ...patch, key: "1/unknown" })).status(), 403);
  await shot(g, "shared-guest");
  await g.getByLabel("עריכת כמות במלאי אורז בסמטי").click();
  await g.fill("textarea", "21");
  await click("שמירה", g);
  await g.getByText("21", { exact: true }).waitFor();
  await click("סגירה", dlg);
  await dir.click();
  await p
    .locator(".productrow strong")
    .getByText("21", { exact: true })
    .or(p.locator(".productrow strong").filter({ hasText: "21" }))
    .first()
    .waitFor();
  await click("קישורי שיתוף");
  await click("ביטול גישה", dlg);
  await click("אישור ביטול גישה", dlg);
  await g.getByText(/אין גישה לקישור/).waitFor();
  assert.equal((await post({ op: "read" })).status(), 404);
  assert.deepEqual(errors, []);
  console.log(
    "PASS folder-only data, multiple pages, read-only checks, stable permission change, restricted write-back and revocation",
  );
} catch (e) {
  await shot(p, "share-failure");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
  await server.close();
}
