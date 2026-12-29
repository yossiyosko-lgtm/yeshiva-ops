import { Sharing } from "./Sharing";
import { Install } from "../components/Install";
import Stats from "./Stats";
import { ChartColumn } from "lucide-react";
import Notes from "./Notes";
import UndoBar from "../components/UndoBar";
import Campus from "../components/Campus";
import { useState, useEffect } from "react";
import {
  BookOpen,
  LayoutDashboard,
  Boxes,
  Truck,
  ShoppingCart,
  Wrench,
  ListChecks,
  Users,
  History,
  Plus,
  Menu,
  X,
  CalendarDays,
  Database,
  StickyNote,
  Bell,
  Clock3,
  ChevronLeft,
} from "lucide-react";
import type { State } from "../types/database";
import Editor, { type Edit } from "../components/Editor";
import { demo } from "../db/localDb";
import { summary } from "../services/ops";
import { notifications } from "../services/notifications";
import Home from "./Home";
import Lists from "./Lists";
export const pages = [
  "מבט על",
  "מלאי",
  "הזמנות",
  "רשימת קניות",
  "תקלות",
  "רשימות בדיקה",
  "ספקים וצוות",
  "יומן פעולות",
  "פתקים",
  "סטטיסטיקה",
];
const icons = [
  LayoutDashboard,
  Boxes,
  Truck,
  ShoppingCart,
  Wrench,
  ListChecks,
  Users,
  History,
  StickyNote,
  ChartColumn,
];
export const adds: Edit["kind"][] = [
  "הזמנה",
  "מוצר",
  "הזמנה",
  "פריט לקניות",
  "תקלה",
  "תבנית",
  "ספק",
];
export type Props = {
  s: State;
  open: (e: Edit) => void;
  go: (i: number, f?: string) => void;
  run: (fn: () => Promise<unknown>) => void;
};
export default function App({ s }: { s: State }) {
  const [page, set] = useState(0),
    [filter, by] = useState(""),
    [edit, open] = useState<Edit>(),
    [menu, show] = useState(false),
    [toast, msg] = useState(""),
    [alerts, bell] = useState(false);
  const { urgent, late, low } = summary(s);
  const [direction, travel] = useState(1);
  useEffect(() => {
    if (!alerts) return;
    const dismiss = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".alerts,.bellToggle")) bell(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") bell(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [alerts]);
  const go = (i: number, f = "") => {
    travel(i > page ? 1 : -1);
    set(i);
    by(f);
    show(false);
    bell(false);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (toast) {
      const n = setTimeout(() => msg(""), 3200);
      return () => clearTimeout(n);
    }
  }, [toast]);
  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      msg((e as Error).message);
    }
  }
  const props = { s, open, go, run };
  return (
    <>
      <aside className={menu ? "visible" : ""}>
        <header>
          <div className="brand">
            <BookOpen />
            <span>
              Yeshiva Ops<small>ניהול הישיבה</small>
            </span>
          </div>
          <button className="mobile" onClick={() => show(false)}>
            <X />
          </button>
        </header>
        <nav>
          {pages.map((n, i) => {
            const I = icons[i];
            return (
              <button
                key={n}
                className={i === page ? "active" : ""}
                onClick={() => go(i)}
              >
                <I />
                {n}
                {i === 4 && urgent.length > 0 && <b>{urgent.length}</b>}
              </button>
            );
          })}
        </nav>
        <Sharing s={s} /> <Install />
        <div className="bottom">
          <Database />
          שמירה מקומית
        </div>
        <button
          className="switch"
          onClick={() => {
            localStorage.setItem("ops-workspace", demo ? "live" : "demo");
            location.reload();
          }}
        >
          {demo ? "מעבר לנתוני הישיבה" : "מעבר להדגמה"}
        </button>
      </aside>
      {menu && (
        <button
          aria-label="סגירת תפריט"
          className="shade"
          onClick={() => show(false)}
        />
      )}
      <main>
        <div className="top">
          <button
            className="mobile"
            aria-label="תפריט"
            onClick={() => show(true)}
          >
            <Menu />
          </button>
          <div className="flex">
            <CalendarDays />
            {demo && <em>הדגמה</em>}
            {new Date().toLocaleDateString("he-IL", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
          <button
            className="noteJump"
            aria-label="פתק מהיר"
            onClick={() => go(8)}
          >
            <StickyNote />
            <span>פתק מהיר</span>
          </button>
          <Install shortcut />
          <button
            className="bellToggle"
            aria-expanded={alerts}
            aria-label="התראות"
            onClick={() => bell(!alerts)}
          >
            <Bell />
            {!!(urgent.length + late.length + low.length) && <i />}
          </button>
          {alerts && (
            <article className="alerts">
              <header>
                <h2>מרכז ההתראות</h2>
                <button aria-label="סגירת התראות" onClick={() => bell(false)}>
                  <X />
                </button>
              </header>
              <button onClick={() => go(4, "urgent")}>
                <Wrench />
                <span>
                  {urgent.length}{" "}
                  {urgent.length === 1 ? "תקלה דחופה" : "תקלות דחופות"}
                </span>
                <ChevronLeft />
              </button>
              <button onClick={() => go(2, "late")}>
                <Clock3 />
                <span>{late.length} הזמנות באיחור</span>
                <ChevronLeft />
              </button>
              <button onClick={() => go(1, "low")}>
                <Boxes />
                <span>{low.length} מוצרים מתחת לסף</span>
                <ChevronLeft />
              </button>
              {notifications.native && (
                <button onClick={() => run(() => notifications.enable(s))}>
                  הפעלת תזכורות מקומיות
                </button>
              )}
            </article>
          )}
        </div>
        <div className="wrap" data-screen={page} data-direction={direction}>
          <header
            key={"heading-" + page}
            className={page === 0 ? "heading hero" : "heading"}
          >
            {page === 0 && <Campus />}
            <div>
              <h1>{pages[page]}</h1>
              <small>
                {page === 0
                  ? urgent.length
                    ? urgent.length === 1
                      ? "תקלה דחופה אחת לטיפול"
                      : urgent.length + " תקלות דחופות לטיפול"
                    : "אין תקלות דחופות כרגע"
                  : page === 1
                    ? "תיקיות, מוצרים וספירות"
                    : page === 7
                      ? "מעקב ושחזור שינויים"
                      : "ניהול " + pages[page]}
              </small>
            </div>
            {page !== 1 && page !== 5 && page < 7 && (
              <button
                className="primary"
                onClick={() => open({ kind: adds[page] })}
              >
                <Plus />
                {
                  [
                    "הזמנה חדשה",
                    "מוצר חדש",
                    "הזמנה חדשה",
                    "הוספת פריט",
                    "תקלה חדשה",
                    "תבנית חדשה",
                    "איש קשר חדש",
                  ][page]
                }
              </button>
            )}
          </header>
          <div hidden={page !== 8}>
            <Notes s={s} open={open} />
          </div>
          {page === 9 ? (
            <Stats {...props} />
          ) : page === 8 ? null : page === 0 ? (
            <Home {...props} />
          ) : (
            <Lists
              key={page + filter}
              {...props}
              page={page}
              initial={filter}
            />
          )}
        </div>
      </main>
      <div className="dock">
        {[0, 1, 2, 4, 10].map((i) => {
          const I = icons[i] || Menu;
          return (
            <button
              key={i}
              className={page === i ? "selected" : ""}
              onClick={() => (i === 10 ? show(true) : go(i))}
            >
              <I />
              {pages[i] || "עוד"}
            </button>
          );
        })}
      </div>
      {edit && (
        <Editor
          edit={edit}
          s={s}
          close={(m) => {
            open(undefined);
          }}
        />
      )}
      <UndoBar />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
