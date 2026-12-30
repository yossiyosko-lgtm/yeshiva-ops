import {
  cloudEvents,
  endpoint,
  owner,
  sync as cloudSync,
} from "../services/cloud";
import { Capacitor } from "@capacitor/core";
import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Eye,
  Link2,
  Plus,
  Pencil,
  X,
  Folder,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  links,
  makeLink,
  saveLink,
  revoke,
  shareURL,
  project,
  sections,
  folderTree,
  captions,
  request,
  type Link,
  type Row,
  type Snapshot,
} from "../services/shares";
import type { State } from "../types/database";
import { demo } from "../db/localDb";
const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const available = Boolean(owner()) || (local && !Capacitor.isNativePlatform());
function Fields({ row }: { row: Row }) {
  return (
    <>
      {Object.entries(row.fields).map(
        ([k, v]) =>
          (v || row.allow.includes(k)) && (
            <p key={k}>
              <small>{captions[k]}</small>
              {v || "—"}
            </p>
          ),
      )}
    </>
  );
}
export function Sharing({ s }: { s: State }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, list] = useState(links),
    [draft, set] = useState<Link>(),
    [error, fail] = useState(""),
    [status, say] = useState(""),
    [busy, wait] = useState(false),
    [remove, ask] = useState(""),
    [preview, peek] = useState(false);
  const [open, show] = useState(false);
  useEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);
  const syncing = useRef(false);
  useEffect(() => {
    async function sync() {
      if (syncing.current) return;
      syncing.current = true;
      try {
        for (const l of links()) {
          try {
            if (await saveLink(l))
              fail("שינוי מקביל לא הוחל. הנתונים המקומיים נשמרו.");
          } catch {
            fail(
              "הסנכרון נכשל עבור " + l.name + ". בדקו את החיבור לשירות השיתוף.",
            );
          }
        }
      } finally {
        syncing.current = false;
      }
    }
    if (owner()) {
      const update = () => list(links());
      cloudEvents.addEventListener("links", update);
      window.addEventListener("storage", update);
      return () => {
        cloudEvents.removeEventListener("links", update);
        window.removeEventListener("storage", update);
      };
    }
    if (!available) return;
    void sync();
    const t = setInterval(sync, 5000);
    const refresh = () => list(links());
    window.addEventListener("storage", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  function edit(l?: Link) {
    set(l);
    fail("");
    say("");
    ask("");
    peek(false);
    ref.current?.scrollTo(0, 0);
  }
  const current = items.some((x) => x.token === draft?.token);
  async function perform(fn: () => Promise<unknown>, msg: string) {
    wait(true);
    fail("");
    say("");
    try {
      const conflict = await fn();
      list(links());
      edit();
      say(conflict ? "השינויים נשמרו. עריכה מקבילה לא הוחלה." : msg);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const view = draft ? project(s, draft) : null;
  return (
    <>
      <button
        className="shareOpen"
        onClick={() => {
          if (owner()) void cloudSync();
          set(undefined);
          list(links());
          show(true);
        }}
      >
        <Link2 />
        קישורי שיתוף
      </button>
      {open && (
        <dialog
          ref={ref}
          className="sharePanel"
          onClose={() => {
            show(false);
            edit();
          }}
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <header>
            <h2>
              {draft ? (current ? "עריכת קישור" : "קישור חדש") : "קישורי שיתוף"}
            </h2>
            <button
              disabled={busy}
              aria-label="סגירה"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </header>
          {owner() ? (
            <small className="localHint">
              כל מי שמחזיק בקישור יוכל לגשת לבחירה עד לביטולו.
            </small>
          ) : !available && endpoint ? (
            <p>
              לשיתוף בין מכשירים, עברו לנתוני הישיבה וחברו את המכשיר דרך סנכרון
              בענן.
            </p>
          ) : available ? (
            <small className="localHint">
              סביבה מקומית · הקישורים עובדים במחשב הזה בלבד כשהשרת פעיל.
            </small>
          ) : (
            <p role="status">
              שיתוף בקישור זמין כרגע רק במחשב שמריץ את שרת השיתוף המקומי. שיתוף
              בין מכשירים עדיין אינו זמין.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {status && <p role="status">{status}</p>}
          {draft && view ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void perform(
                  () =>
                    saveLink(
                      { ...draft, name: draft.name.trim() },
                      !current,
                      true,
                    ),
                  current
                    ? "ההרשאות עודכנו באותו קישור"
                    : "הקישור נוצר. אפשר להעתיק אותו עכשיו.",
                );
              }}
            >
              <label>
                שם הקישור
                <input
                  required
                  maxLength={72}
                  placeholder="למשל צוות המטבח"
                  value={draft.name}
                  onChange={(e) => set({ ...draft, name: e.target.value })}
                />
              </label>
              <div className="access">
                {[false, true].map((b) => (
                  <button
                    type="button"
                    key={String(b)}
                    aria-pressed={draft.edit === b}
                    onClick={() => set({ ...draft, edit: b })}
                  >
                    {b ? <Pencil /> : <Eye />}
                    {b ? "עריכה" : "צפייה בלבד"}
                  </button>
                ))}
              </div>
              <small>
                {draft.edit
                  ? "עריכת שדות קיימים בלבד. מבט על, יומן וסטטיסטיקה זמינים לצפייה."
                  : "מקבלי הקישור יוכלו לצפות במידע שבחרת."}{" "}
                {demo ? "סביבת הדגמה" : "נתוני הישיבה"}
              </small>
              <b>אילו דפים לשתף?</b>
              <div className="scopegrid">
                {sections.map((title, i) => {
                  const active = draft.pages.includes(i);
                  const dirs = i === 1 || i === 5 ? folderTree(s, i) : null;
                  const folders = draft.folders[i];
                  return (
                    <div key={i} className={active ? "scopeon" : ""}>
                      <label>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            set({ ...draft, pages: toggle(draft.pages, i) })
                          }
                        />
                        {title}
                      </label>
                      {active && i === 5 && (
                        <small>תבניות בלבד, ללא תשובות משיחות קודמות</small>
                      )}
                      {active && i === 8 && (
                        <small>טקסט בלבד, ללא שרטוטים</small>
                      )}
                      {active && dirs && (
                        <>
                          <label>
                            <input
                              type="checkbox"
                              checked={!folders}
                              onChange={() => {
                                const next = { ...draft.folders };
                                if (folders) delete next[i];
                                else next[i] = [];
                                set({ ...draft, folders: next });
                              }}
                            />
                            כל הדף
                          </label>
                          {!dirs.options.length && (
                            <small>אין תיקיות בדף זה</small>
                          )}
                          {dirs.options.map((f) => (
                            <label key={f.id}>
                              <input
                                type="checkbox"
                                checked={!!folders?.includes(f.id)}
                                onChange={() =>
                                  set({
                                    ...draft,
                                    folders: {
                                      ...draft.folders,
                                      [i]: toggle(folders || [], f.id),
                                    },
                                  })
                                }
                              />
                              <Folder />
                              {dirs.path(f.id)}
                            </label>
                          ))}
                          {folders && !folders.length && (
                            <small>בחרו לפחות תיקייה אחת</small>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              {draft.pages.some((p) => draft.folders[p]) && (
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={draft.children}
                    onChange={() =>
                      set({ ...draft, children: !draft.children })
                    }
                  />
                  כולל תיקיות משנה
                </label>
              )}
              <small>
                כל מי שמחזיק בקישור יקבל את ההרשאות האלה. השתמשו בפרופיל דפדפן
                נפרד מזה של מנהל המערכת. שינויים מסתנכרנים כשהמערכת שלך פתוחה.
                אפשר לבטל גישה בכל עת.
              </small>
              <button type="button" onClick={() => peek(!preview)}>
                <Eye />
                {preview ? "סגירת תצוגה" : "תצוגה לפני שיתוף"} ·{" "}
                {view.sections.reduce((n, x) => n + x.rows.length, 0)} רשומות
              </button>
              {preview && (
                <div className="sharePreview">
                  {view.sections.map((x) => (
                    <section key={x.page}>
                      <h3>{x.title}</h3>
                      {x.rows.map((r) => (
                        <details key={r.key}>
                          <summary>
                            {r.path} {r.title}
                          </summary>
                          <Fields row={r} />
                        </details>
                      ))}
                    </section>
                  ))}
                </div>
              )}
              <footer>
                <button
                  className="primary"
                  disabled={
                    busy ||
                    !draft.name.trim() ||
                    !draft.pages.length ||
                    draft.pages.some((i) => draft.folders[i]?.length === 0)
                  }
                >
                  {current ? "שמירת הרשאות" : "יצירת קישור"}
                </button>
                <button type="button" disabled={busy} onClick={() => edit()}>
                  חזרה
                </button>
              </footer>
            </form>
          ) : (
            <>
              <button
                className="primary"
                disabled={!available}
                onClick={() => edit(makeLink())}
              >
                <Plus />
                יצירת קישור
              </button>
              {!items.length && (
                <div className="shareEmpty">
                  <ShieldCheck />
                  <h3>גישה לפי תפקיד</h3>
                  <p>
                    בחרו דפים או תיקיות והגדירו מה אפשר לשנות. לדוגמה, שיתוף
                    תיקיית חומרי הניקוי בלבד עם צוות התחזוקה.
                  </p>
                </div>
              )}
              {items.map((l) => (
                <section key={l.token} className="linkCard">
                  <header>
                    <strong>{l.name}</strong>
                    <em>{l.edit ? "עריכה" : "צפייה בלבד"}</em>
                  </header>
                  <small>
                    {l.pages
                      .map(
                        (i) =>
                          sections[i] +
                          (l.folders[i]
                            ? " · " +
                              l.folders[i]
                                .map(
                                  (id) =>
                                    folderTree(s, i).nodes.get(id)?.name ||
                                    "תיקייה שהוסרה",
                                )
                                .join(", ")
                            : ""),
                      )
                      .join(" / ")}
                  </small>
                  <input
                    aria-label={"כתובת " + l.name}
                    readOnly
                    dir="ltr"
                    value={shareURL(l)}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="actions">
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(shareURL(l));
                          say("הקישור הועתק");
                        } catch {
                          fail("אפשר להעתיק ידנית משדה הכתובת");
                        }
                      }}
                    >
                      <Copy />
                      העתקה
                    </button>
                    <button onClick={() => edit(l)}>
                      <Pencil />
                      עריכת הרשאות
                    </button>
                    <button className="danger" onClick={() => ask(l.token)}>
                      ביטול גישה
                    </button>
                  </div>
                  {remove === l.token && (
                    <div>
                      <p>לבטל את הקישור לצמיתות?</p>
                      <button
                        disabled={busy}
                        onClick={() => perform(() => revoke(l), "הגישה בוטלה")}
                      >
                        אישור ביטול גישה
                      </button>
                      <button onClick={() => ask("")}>חזרה</button>
                    </div>
                  )}
                </section>
              ))}
            </>
          )}
        </dialog>
      )}
    </>
  );
}
export function Guest({ token }: { token: string }) {
  const [view, set] = useState<Snapshot>(),
    [page, select] = useState(0),
    [error, fail] = useState(""),
    [status, say] = useState(""),
    [edit, choose] = useState<{
      key: string;
      field: string;
      version: number;
    }>(),
    [query, search] = useState("");
  const version = useRef(0),
    latest = useRef(0);
  async function refresh() {
    const task = ++latest.current;
    try {
      const res = await request(token, "read");
      if (task !== latest.current || res.version < version.current) return;
      if (
        edit &&
        !res.data.sections.some((s) =>
          s.rows.some(
            (r) => r.key === edit.key && r.allow.includes(edit.field),
          ),
        )
      )
        choose(undefined);
      version.current = res.version;
      set(res.data);
      fail("");
    } catch {
      if (task !== latest.current) return;
      set(undefined);
      choose(undefined);
      fail("אין גישה לקישור. ייתכן שהוא בוטל או שהשרת אינו זמין.");
    }
  }
  useEffect(() => {
    void refresh();
    const t = setInterval(
      () => {
        if (!document.hidden) void refresh();
      },
      token.startsWith("c-") ? 12000 : 4000,
    );
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const current =
    view?.sections.find((x) => x.page === page) || view?.sections[0];
  const rows = current?.rows.filter((r) =>
    [r.title, r.path, ...Object.values(r.fields)]
      .join(" ")
      .includes(query.trim()),
  );
  return (
    <main className="guest">
      <header>
        <h1>{view?.name || "קישור שיתוף"}</h1>
        <button onClick={refresh}>
          <RefreshCw />
          רענון
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {!view && !error && <p>בדיקת הרשאות…</p>}
      {view && current && (
        <>
          <small>
            {view.edit ? "עריכה מוגבלת" : "צפייה בלבד"} · Yeshiva Ops
          </small>
          <div className="access">
            {view.sections.map((x) => (
              <button
                key={x.page}
                aria-pressed={current.page === x.page}
                onClick={() => {
                  choose(undefined);
                  search("");
                  select(x.page);
                }}
              >
                {x.title}
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder="חיפוש בדף…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {status && <p role="status">{status}</p>}
          {!rows?.length && <p>אין פריטים להצגה</p>}
          {rows?.map((r) => (
            <article key={r.key}>
              <small>{r.path}</small>
              <h2>{r.title}</h2>
              {Object.entries(r.fields).map(([k, v]) =>
                v || r.allow.includes(k) ? (
                  <div className="guestField" key={k}>
                    <strong>{captions[k]}</strong>
                    {r.allow.includes(k) &&
                    edit?.key === r.key &&
                    edit.field === k ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const value = String(
                            new FormData(e.currentTarget).get("value"),
                          ).trim();
                          try {
                            await request(token, "edit", {
                              key: r.key,
                              field: k,
                              value,
                              version: edit.version,
                            });
                            say(
                              token.startsWith("c-")
                                ? "השינוי נשמר בישיבה."
                                : "השינוי נשמר בשיתוף ויועבר לבעל הקישור בחיבור הבא.",
                            );
                            choose(undefined);
                            await refresh();
                          } catch (ex) {
                            say((ex as Error).message);
                            choose(undefined);
                            await refresh();
                          }
                        }}
                      >
                        <textarea
                          required
                          name="value"
                          maxLength={3000}
                          defaultValue={v}
                        />
                        <button className="primary">שמירה</button>
                        <button type="button" onClick={() => choose(undefined)}>
                          ביטול
                        </button>
                      </form>
                    ) : (
                      <>
                        <span>{v}</span>
                        {r.allow.includes(k) && (
                          <button
                            aria-label={"עריכת " + captions[k] + " " + r.title}
                            onClick={() => {
                              say("");
                              choose({
                                key: r.key,
                                field: k,
                                version: version.current,
                              });
                            }}
                          >
                            <Pencil />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ) : null,
              )}
            </article>
          ))}
        </>
      )}
    </main>
  );
}
