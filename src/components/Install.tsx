import { useEffect, useRef, useState } from "react";
import { registerPlugin } from "@capacitor/core";
import { Smartphone, Download, X } from "lucide-react";
import { notifications } from "../services/notifications";
const updater = registerPlugin<{ panel(): Promise<void> }>("AppUpdates");
const site = new URL("./", location.href);
const connect = "yeshivaops://updates?source=" + encodeURIComponent(site.href);
const android = /Android/i.test(navigator.userAgent);
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
export function Install({ shortcut = false }: { shortcut?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ready, set] = useState(false);
  const [visible, show] = useState(!localStorage.getItem("ops-installed"));
  useEffect(() => {
    if (notifications.native || !android) return;
    function refresh() {
      fetch(new URL("android/release.json", site), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((v) =>
          set(
            !!v &&
              Number.isInteger(v.versionCode) &&
              /^[0-9a-f]{64}$/i.test(v.sha256),
          ),
        )
        .catch(() => set(false));
    }
    refresh();
  }, []);
  if (notifications.native)
    return shortcut ? null : (
      <button className="switch" onClick={() => void updater.panel()}>
        <Download />
        עדכוני אפליקציה
      </button>
    );
  if (
    (!android && !ios) ||
    matchMedia("(display-mode: standalone)").matches ||
    (shortcut && (!visible || (android && !ready)))
  )
    return null;
  return (
    <>
      <button
        className={shortcut ? "installShortcut" : "switch"}
        aria-label="התקנת האפליקציה"
        onClick={() => ref.current?.showModal()}
      >
        <Smartphone />
        {!shortcut && "התקנת האפליקציה"}
      </button>
      <dialog className="installGuide" ref={ref}>
        <header>
          <h2>Yeshiva Ops בטלפון</h2>
          <button aria-label="סגירה" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </header>
        {ios ? (
          <p>ב־Safari פתחו שיתוף ובחרו ״הוספה למסך הבית״. זוהי גרסת האתר.</p>
        ) : (
          <>
            <p>
              הנתונים נשמרים בנפרד בכל מכשיר ובכל דפדפן. התקנה ראשונה לא מעבירה
              את הרשומות מהאתר.
            </p>
            {ready ? (
              <>
                <a
                  className="primary"
                  href={new URL("android/Yeshiva-Ops.apk", site).href}
                  download
                >
                  1 · הורדת האפליקציה לאנדרואיד
                </a>
                <p>
                  פתחו את הקובץ, אשרו התקנה וחזרו לכאן כדי לחבר את האפליקציה
                  לעדכונים.
                </p>
                {site.protocol === "https:" && (
                  <a href={connect}>2 · פתיחת האפליקציה וחיבור לעדכונים</a>
                )}
              </>
            ) : (
              <p>קובץ ההתקנה עדיין לא זמין באתר הזה.</p>
            )}
            <details>
              <summary>עזרה בהתקנה במכשיר Samsung</summary>
              <p>
                אם ההתקנה נחסמה, בדקו בהגדרות האבטחה והפרטיות את הרשאות המקור
                ואת מצב החסימה האוטומטית. אשרו רק קובץ ממקור מהימן. במכשיר מנוהל
                פנו למנהל. אפשר להמשיך להשתמש באתר.
              </p>
              <a
                href="https://www.samsung.com/us/support/troubleshoot/TSG10001914/"
                target="_blank"
                rel="noreferrer"
              >
                מדריך Samsung
              </a>
            </details>
          </>
        )}
        <button
          onClick={() => {
            localStorage.setItem("ops-installed", "1");
            show(false);
            ref.current?.close();
          }}
        >
          כבר התקנתי · הסתרת הקיצור
        </button>
      </dialog>
    </>
  );
}
