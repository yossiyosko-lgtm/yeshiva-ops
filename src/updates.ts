// Keep every tab on the installed release. An unfinished form must not be lost.
export async function watchRelease() {
  const sw = navigator.serviceWorker;
  const release = document.querySelector<HTMLMetaElement>(
    'meta[name="ops-release"]',
  )?.content;
  if (!release) return;
  let switching = false;
  function refresh() {
    if (switching) return;
    const dirty = document.querySelector(
      "dialog[open],.paper button.primary:enabled,.countrow form input:not(:placeholder-shown)",
    );
    if (dirty) {
      if (!document.querySelector("#release-notice")) {
        const bar = document.createElement("button");
        bar.id = "release-notice";
        bar.textContent = "גרסה חדשה מוכנה · שמרו את העריכה ולחצו לעדכון";
        bar.onclick = () => {
          if (
            !document.querySelector(
              "dialog[open],.paper button.primary:enabled,.countrow form input:not(:placeholder-shown)",
            ) ||
            confirm("לעדכן כעת ולוותר על העריכה שלא נשמרה?")
          )
            location.reload();
        };
        document.body.appendChild(bar);
        const timer = setInterval(() => {
          if (
            !document.querySelector(
              "dialog[open],.paper button.primary:enabled,.countrow form input:not(:placeholder-shown)",
            )
          ) {
            clearInterval(timer);
            refresh();
          }
        }, 900);
      }
      return;
    }
    switching = true;
    location.reload();
  }
  const identify = () => sw.controller?.postMessage("ops-version");
  sw.addEventListener("message", (e) => {
    if (
      e.source === sw.controller &&
      e.data?.type === "ops-release" &&
      e.data.release !== release
    )
      refresh();
  });
  sw.addEventListener("controllerchange", identify);
  const registration = await sw.register("./sw.js", { updateViaCache: "none" });
  const check = () => {
    if (!navigator.onLine || switching) return;
    if (!registration.installing) void registration.update().catch(() => {});
  };
  window.addEventListener("online", check);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", () => {
    identify();
    check();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
  setInterval(() => {
    if (!document.hidden) check();
  }, 30000);
  await sw.ready;
  if (!registration.installing && !registration.waiting) identify();
}
