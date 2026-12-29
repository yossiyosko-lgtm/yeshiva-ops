const release = "1798567131050";
const files = ["index.html","assets/heebo-hebrew-wght-normal-D2wPCk8Y.woff2","assets/heebo-math-wght-normal-CJjnFdQ9.woff2","assets/heebo-latin-ext-wght-normal-BKkvUzJm.woff2","assets/heebo-symbols-wght-normal-eUPc0v6U.woff2","assets/heebo-latin-wght-normal-cK9hSio6.woff2","assets/index-CqZuRcmE.css","assets/db-B-V9BfYW.js","assets/react-t-g94lUe.js","assets/index-DjFQuU_a.js","assets/updates-BR0FgJlc.js","assets/web-CNQg7vp9.js"];
const scope = self.registration.scope;
const prefix = "ops-" + scope + "-";
const name = prefix + "release-" + release;
const shell = new URL("index.html", scope).href;
const local = new Set(files.map((f) => new URL(f, scope).href));
const notify = (client) => client.postMessage({ type: "ops-release", release });
self.onmessage = (event) => {
  if (event.data === "ops-version") notify(event.source);
};
self.oninstall = (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      try {
        await cache.addAll(
          files.map((f) => new Request(new URL(f, scope), { cache: "reload" })),
        );
        const html = await (
          await cache.match(shell, { ignoreVary: true })
        ).text();
        if (!html.includes('name="ops-release" content="' + release + '"'))
          throw Error("Mixed deployment");
        await self.skipWaiting();
      } catch (error) {
        await caches.delete(name);
        throw error;
      }
    })(),
  );
self.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (k) => k.startsWith(prefix) && k !== name,
      );
      const legacy = old.some((k) => /^\d+$/.test(k.slice(prefix.length)));
      await self.clients.claim();
      await Promise.all(old.map((k) => caches.delete(k)));
      const tabs = await self.clients.matchAll({ type: "window" });
      for (const tab of tabs) {
        if (!tab.url.startsWith(scope)) continue;
        // Pre-updater clients cannot receive release events. Upgrade those once.
        if (legacy) void tab.navigate(tab.url).catch(() => {});
        else notify(tab);
      }
    })(),
  );
self.onfetch = (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(scope)) return;
  url.search = "";
  url.hash = "";
  const navigation =
    request.mode === "navigate" && (url.href === scope || url.href === shell);
  if (!navigation && !local.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      if (navigation) {
        try {
          const live = await fetch(request, {
            cache: "no-store",
            signal: AbortSignal.timeout(3500),
          });
          if (
            live.ok &&
            (await live.clone().text()).includes(
              'name="ops-release" content="' + release + '"',
            )
          )
            return live;
          void self.registration.update().catch(() => {});
        } catch {}
      }
      return (
        (await cache.match(navigation ? shell : url.href, {
          ignoreVary: true,
        })) || fetch(request)
      );
    })(),
  );
};
