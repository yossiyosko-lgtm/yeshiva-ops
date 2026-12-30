import { useEffect, useState } from "react";
import { Cloud, CloudCheck, Database, X, RefreshCw } from "lucide-react";
import { changes, demo } from "../db/localDb";
import {
  cloudEvents,
  owner,
  sync,
  connect,
  status,
  conflict,
  disconnect,
  endpoint,
} from "../services/cloud";
export default function CloudPanel() {
  const [open, show] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [, tick] = useState(0);
  const connected = !!owner();
  useEffect(() => {
    if (!connected) return;
    let timer: number;
    const run = () => {
      if (!document.hidden && navigator.onLine) void sync();
    };
    const saved = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => void sync(), 600);
    };
    const update = () => tick((n) => n + 1);
    const other = () => {
      if (!owner()) location.reload();
    };
    cloudEvents.addEventListener("update", update);
    window.addEventListener("online", run);
    window.addEventListener("storage", other);
    document.addEventListener("visibilitychange", run);
    changes.addEventListener("saved", saved);
    const t = setInterval(run, 30000);
    run();
    return () => {
      clearTimeout(timer);
      clearInterval(t);
      window.removeEventListener("online", run);
      window.removeEventListener("storage", other);
      document.removeEventListener("visibilitychange", run);
      changes.removeEventListener("saved", saved);
      cloudEvents.removeEventListener("update", update);
    };
  }, [connected]);
  async function act(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "לא ניתן להתחבר. בדקו את החיבור לרשת."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  if (!endpoint)
    return (
      <div className="bottom">
        <Database />
        שמירה מקומית
      </div>
    );
  return (
    <>
      <button className="bottom cloudBtn" onClick={() => show(true)}>
        {connected ? <CloudCheck /> : <Cloud />}
        <span>
          סנכרון בענן<small>{connected ? status : "שמירה מקומית"}</small>
        </span>
      </button>
      {open && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          className="cloudPanel"
          onClose={() => show(false)}
        >
          <header>
            <h2>סנכרון בענן</h2>
            <button aria-label="סגירה" onClick={() => show(false)}>
              <X />
            </button>
          </header>
          {demo ? (
            <>
              <p>
                נתוני ההדגמה נשארים במכשיר. לחיבור האתר והאפליקציה יש לעבור
                לנתוני הישיבה.
              </p>
              <button
                className="primary"
                onClick={() => {
                  localStorage.setItem("ops-workspace", "live");
                  location.reload();
                }}
              >
                מעבר לנתוני הישיבה
              </button>
            </>
          ) : connected ? (
            <>
              <p role="status">{status}</p>
              {conflict ? (
                <>
                  <p>
                    בחירה תחליף את מלוא הנתונים בעותק הנבחר. לפני ההחלפה שני
                    העותקים יגובו במכשיר זה.
                  </p>
                  {(["remote", "local"] as const).map((v) => (
                    <button
                      key={v}
                      disabled={busy}
                      onClick={() => {
                        if (confirm("לאשר החלפה של כל הנתונים בעותק הנבחר?"))
                          void act(() => sync(v));
                      }}
                    >
                      {v === "local"
                        ? "החלפת הענן בנתוני המכשיר"
                        : "החלפת נתוני המכשיר בעותק הענן"}
                    </button>
                  ))}
                </>
              ) : (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => act(() => sync())}
                >
                  <RefreshCw />
                  סנכרון עכשיו
                </button>
              )}
              <p>
                הסנכרון פעיל בזמן שהמערכת פתוחה. בחזרה לרשת יישלחו גם שינויים
                שנשמרו במכשיר.
              </p>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "להפסיק סנכרון? העותק המקומי יישאר במכשיר וקישורי השיתוף יישארו פעילים.",
                    )
                  )
                    disconnect();
                }}
              >
                ניתוק המכשיר
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const key = String(
                  new FormData(e.currentTarget).get("secret"),
                ).trim();
                void act(() => connect(key));
              }}
            >
              <p>
                הזינו את אותו מפתח ניהול פרטי באתר ובאפליקציה. החיבור יעלה את
                נתוני הישיבה ויומן הפעולות ל־Supabase וימזג שינויים. רשומות
                שנוצרו בנפרד עשויות להופיע פעמיים.
              </p>
              <label>
                טעינת מפתח מקובץ פרטי
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={async (e) => {
                    const input = e.currentTarget,
                      f = input.files?.[0],
                      box = input.form?.elements.namedItem("secret");
                    if (!(box instanceof HTMLInputElement) || !f) return;
                    box.value = "";
                    try {
                      if (f.size > 128) throw Error();
                      const value = (await f.text()).trim();
                      if (!/^[a-f0-9]{64}$/.test(value)) throw Error();
                      box.value = value;
                      fail("");
                    } catch {
                      input.value = "";
                      fail("יש לבחור את קובץ המפתח הפרטי של הישיבה");
                    }
                  }}
                />
              </label>
              <label>
                מפתח ניהול
                <input
                  type="password"
                  autoComplete="off"
                  name="secret"
                  dir="ltr"
                  required
                />
              </label>
              <small>
                המפתח מקנה גישה מלאה ונשמר במכשיר. לגישה חלקית השתמשו בקישורי
                שיתוף בלבד.
              </small>
              <button className="primary" disabled={busy}>
                חיבור וסנכרון
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </dialog>
      )}
    </>
  );
}
