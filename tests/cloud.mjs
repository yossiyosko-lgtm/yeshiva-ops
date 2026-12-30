import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
const bundle = execFileSync(process.execPath, [
  "supabase/functions/yeshiva-sync/build.mjs",
]);
const { handle } = await import(
  "data:text/javascript;base64," + bundle.toString("base64")
);
const online = Boolean(process.env.OPS_REMOTE_QA);
if (!online)
  assert.equal(
    process.env.VITE_OPS_EDGE,
    "http://127.0.0.1:4489/",
    "Use a dedicated mock build",
  );
if (online) assert.equal(process.env.VITE_OPS_SPACE, "qa");
const owner = online
  ? process.env.OPS_REMOTE_QA
  : randomBytes(32).toString("hex");
const record = {
  owner_hash: createHash("sha256").update(owner).digest("hex"),
  version: 0,
  payload: JSON.stringify({ state: null, links: [] }),
};
const endpoint = online
  ? "https://lwfxlmapvpizvorsevev.supabase.co/functions/v1/yeshiva-sync"
  : "http://127.0.0.1:4489/";
const db = async (space, v, payload) => {
  assert.equal(space, "qa");
  if (v !== undefined) {
    if (v !== record.version) return null;
    record.payload = payload;
    record.version++;
  }
  return { ...record };
};
const mock = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const r = await handle(
    new Request(endpoint, { method: req.method, body: body || undefined }),
    db,
  );
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(await r.text());
});
if (!online)
  await new Promise((resolve) => mock.listen(4489, "127.0.0.1", resolve));
const server = await preview({ preview: { host: "127.0.0.1", port: 4488 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const post = async (data) =>
  fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(online
        ? { apikey: "sb_publishable_-sTyHTbQDZ9K1ThwUkEC8g_e6jMGNJW" }
        : {}),
    },
    body: JSON.stringify({ workspace: "qa", ...data }),
  });
const cloud = async () => {
  const r = await post({ op: "sync", owner, version: -1 });
  assert.equal(r.status, 200);
  return r.json();
};
const device = async () => {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 840 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(9500);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await click(p, "מעבר לנתוני הישיבה");
  await p.getByText("מעבר להדגמה", { exact: true }).waitFor();
  await p.locator(".cloudBtn").click();
  await p.locator("[name=secret]").fill(owner);
  await click(p, "חיבור וסנכרון");
  await p.locator(".cloudBtn").filter({ hasText: "סונכרן" }).waitFor();
  return p;
};
const refresh = async (p) => {
  await p.locator(".cloudBtn").click();
  await click(p, "סנכרון עכשיו");
  await p
    .getByRole("button", { name: "סנכרון עכשיו" })
    .evaluate((el) => el.disabled);
  await p.locator(".cloudPanel .primary:enabled").waitFor();
  await click(p.locator(".cloudPanel"), "סגירה");
};
try {
  const a = await device();
  assert.equal((await cloud()).state.products.length, 0);
  const b = await device();
  await click(a, "מלאי");
  await click(a, "תיקייה חדשה");
  await a.fill("[name=name]", "מזווה");
  await click(a, "שמירת תיקייה");
  await a.locator(".enterdir").filter({ hasText: "מזווה" }).waitFor();
  await refresh(a);
  await refresh(b);
  await click(b, "מלאי");
  await b.locator(".enterdir").filter({ hasText: "מזווה" }).waitFor();
  console.log(
    "PASS independent devices, live only, folder uploaded and downloaded",
  );
  const { state, version } = await cloud();
  state.products.push(
    {
      id: "prod1",
      name: "אורז",
      unit: "קג",
      current_qty: 4,
      folder_id: state.inventory_folders[0].id,
      category: "מזון",
    },
    { id: "prod2", name: "פרטי", current_qty: 1, folder_id: null },
  );
  const save = await post({
    op: "write",
    owner,
    version,
    state,
  });
  assert.equal(save.status, 200);
  await refresh(a);
  await click(a, "קישורי שיתוף");
  const dlg = a.locator(".sharePanel");
  await click(dlg, "יצירת קישור");
  await dlg.getByLabel("שם הקישור").fill("מטבח");
  await dlg.getByLabel("מלאי", { exact: true }).check();
  await dlg.getByLabel("מזווה", { exact: true }).check();
  await click(dlg, "יצירת קישור");
  const link = await dlg.getByLabel("כתובת מטבח").inputValue();
  const token = link.split("#share=c-")[1];
  assert.ok(
    token && link.startsWith("https://yossiyosko-lgtm.github.io/yeshiva-ops/"),
  );
  const view = await (await post({ op: "read", token })).json();
  assert.equal(view.data.sections[0].rows.length, 1);
  assert.ok(!JSON.stringify(view).includes("פרטי"));
  const patch = {
    op: "edit",
    token,
    key: "1/prod1",
    field: "stock",
    value: "7",
    version: view.version,
  };
  assert.equal((await post(patch)).status, 403);
  assert.equal((await post({ op: "sync", owner: token })).status, 403);
  const g = await browser.newPage({
    viewport: { width: 360, height: 740 },
    serviceWorkers: "block",
  });
  g.setDefaultTimeout(8000);
  await g.goto(url + "#share=c-" + token);
  await g.getByText("אורז", { exact: true }).waitFor();
  await click(dlg, "עריכת הרשאות");
  await click(dlg, "עריכה");
  await click(dlg, "שמירת הרשאות");
  await dlg.getByText("ההרשאות עודכנו באותו קישור").waitFor();
  assert.equal(
    (await post({ ...patch, version: record.version, key: "1/prod2" })).status,
    403,
  );
  assert.equal(
    (await post({ ...patch, version: record.version, field: "name" })).status,
    403,
  );
  assert.equal((await post(patch)).status, 409);
  await click(g, "רענון");
  await g.getByLabel("עריכת כמות במלאי אורז").click();
  await g.fill("textarea", "7");
  await click(g, "שמירה");
  await g.getByText("7", { exact: true }).waitFor();
  await refresh(b);
  await b.locator(".enterdir").filter({ hasText: "מזווה" }).click();
  await b
    .locator(".productrow strong")
    .filter({ hasText: "7" })
    .first()
    .waitFor();
  assert.equal((await cloud()).state.inventory_movements.length, 1);
  await click(dlg, "ביטול גישה");
  await click(dlg, "אישור ביטול גישה");
  await dlg.getByText("הגישה בוטלה").waitFor();
  await click(g, "רענון");
  await g.getByText(/אין גישה/).waitFor();
  assert.equal((await post({ op: "read", token })).status, 404);
  assert.deepEqual(errors, []);
  console.log(
    "PASS guest scope, view vs edit, stale writes, stock movement, revoke",
  );
} finally {
  await browser.close();
  await server.close();
  if (!online) mock.close();
}
