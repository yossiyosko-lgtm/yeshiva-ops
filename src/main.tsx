import { Guest } from "./pages/Sharing";
import { Capacitor } from "@capacitor/core";
import { createRoot } from "react-dom/client";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { read } from "./db/localDb";
import { seed } from "./db/seed";
import App from "./pages/App";
import { notifications } from "./services/notifications";
import "@fontsource-variable/heebo";
import "./style.css";
import "./refresh.css";
import "./design.css";
if (Capacitor.getPlatform() === "android") {
  document.documentElement.classList.add("ops-android");
}
function Root() {
  const s = useLiveQuery(read),
    [, tick] = useState(0);
  useEffect(() => {
    const n = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(n);
  }, []);
  useEffect(() => {
    if (s && notifications.native && localStorage.reminders)
      notifications.refresh(s).catch(console.warn);
  }, [s]);
  return s ? <App s={s} /> : <p>טוען נתונים…</p>;
}
const root = createRoot(document.getElementById("root")!);
const shared = location.hash.startsWith("#share=");
window.addEventListener("hashchange", () => {
  if (shared || location.hash.startsWith("#share=")) location.reload();
});
if (shared) root.render(<Guest token={location.hash.slice(7)} />);
else
  seed()
    .then(() => root.render(<Root />))
    .catch(() =>
      root.render(<p>פתיחת האחסון נכשלה. יש לאפשר שמירת נתונים בדפדפן.</p>),
    );
if (
  import.meta.env.PROD &&
  !notifications.native &&
  "serviceWorker" in navigator
)
  void import("./updates").then((m) => m.watchRelease()).catch(() => {});
