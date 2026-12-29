import { useState } from "react";
import { MapPinned, Plus, ChevronDown } from "lucide-react";
import type { State } from "../types/database";
type Zone = [string, string, number, number, string, RegExp];
const floors: [string, Zone[]][] = [
  [
    "ראשית",
    [
      [
        "ספרייה",
        "ספרייה",
        42,
        78,
        "M8 62L26 44H63L75 55L69 95L58 108H27L8 92Z",
        /ספרי+ה/,
      ],
      [
        "אולם לימוד",
        "אולם לימוד",
        127,
        96,
        "M76 54L89 38H130L155 59L194 69V128L163 163H145L70 96Z",
        /אולם לימוד/,
      ],
      [
        "רחבת הכניסה",
        "כניסה",
        207,
        38,
        "M153 55Q207 0 261 55L237 69H187Z",
        /רחבת הכניסה/,
      ],
      [
        "מבואת כניסה",
        "מבואה",
        222,
        100,
        "M196 71H249V127H196Z",
        /^לובי$|לובי ראשי|כניסה|מבואה|כיפה/,
      ],
      [
        "חדר לימוד",
        "לימוד",
        324,
        70,
        "M285 60L307 37H349L369 56V84L352 100H284Z",
        /חדר לימוד/,
      ],
      [
        "מטבח",
        "מטבח",
        292,
        126,
        "M251 102H350L292 163H280L251 139Z",
        /מטבח(?!ון)/,
      ],
      [
        "מרפסת",
        "מרפסת",
        225,
        170,
        "M164 165L196 130H241L281 165H294L348 109V195H198Z",
        /מרפסת/,
      ],
    ],
  ],
  [
    "תחתונה",
    [
      ["מקלט משוער", "מקלט?", 50, 57, "M10 44L29 26H84V85H28L10 66Z", /מקלט/],
      [
        "פנימייה",
        "פנימייה",
        145,
        77,
        "M86 28H229V101H177L150 134L86 83Z",
        /פנימי+ה|מגורים/,
      ],
      [
        "לובי הפנימייה",
        "לובי",
        220,
        127,
        "M179 103H270V153H175L153 135Z",
        /לובי.*פנימ/,
      ],
      [
        "אגף מזרחי",
        "חדרים",
        310,
        70,
        "M271 29H350L370 47V127H272Z",
        /אגף מזרחי/,
      ],
      [
        "חדר האוכל",
        "חדר אוכל",
        242,
        177,
        "M198 155H304V200H198Z",
        /חדר (ה)?אוכל/,
      ],
    ],
  ],
  [
    "עליונה",
    [
      [
        "מחסן עליון",
        "אחסון",
        46,
        79,
        "M10 62L29 45H69L82 60L66 110H30L10 94Z",
        /אחסון|מחסן עליון/,
      ],
      [
        "משרד",
        "משרד",
        119,
        85,
        "M84 59H158L172 80L116 136L68 110Z",
        /משרד(?! פנימי)/,
      ],
      [
        "משרד פנימי",
        "משרד",
        162,
        140,
        "M117 138L168 86L210 127L160 180Z",
        /משרד פנימי/,
      ],
      [
        "גלריה",
        "גלריה",
        304,
        89,
        "M235 85L283 58H366V110L328 127H239Z",
        /גלריה/,
      ],
    ],
  ],
  [
    "חצר",
    [
      [
        "גינה",
        "גינה",
        97,
        76,
        "M9 58L29 35H171L204 70L137 137L111 115H31L9 98Z",
        /גינה/,
      ],
      ["חצר", "חצר", 268, 131, "M139 139L207 71L357 93L370 184H173Z", /חצר/],
      [
        "הבית הקטן",
        "הבית הקטן",
        306,
        46,
        "M257 16H326V30H356V72H257Z",
        /בית קטן|בית הקטן/,
      ],
    ],
  ],
];
const zones = floors.flatMap((f) => f[1]);
const bySpecificity = [...zones].sort((a, b) => b[0].length - a[0].length);
export const area = (location: string) =>
  zones.find((z) => location.trim() === z[0])?.[0] ||
  bySpecificity.find((z) => z[5].test(location))?.[0] ||
  "אחר";
export default function Building({
  tickets,
  selected,
  select,
  add,
}: {
  tickets: State["tickets"];
  selected: string;
  select: (v: string) => void;
  add: (v: string) => void;
}) {
  const [expanded, toggle] = useState(true);
  const counts = new Map<string, number>();
  for (const t of tickets) {
    const key = area(t.location);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const totals = floors.map(([, rooms]) =>
    rooms.reduce((sum, [id]) => sum + (counts.get(id) || 0), 0),
  );
  const [level, set] = useState(() => totals.indexOf(Math.max(...totals)));
  const choose = (name: string) => select(name === selected ? "" : name);
  return (
    <article className="building">
      <header>
        <h2>
          <MapPinned /> מפת התקלות
        </h2>
        <button aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? "מזעור" : "הצגת מפה"}
          <ChevronDown />
        </button>
      </header>
      {expanded && (
        <>
          <div className="levels">
            {floors.map(([name], i) => (
              <button
                key={name}
                aria-pressed={level === i}
                onClick={() => {
                  set(i);
                  select("");
                }}
              >
                {name}
                {totals[i] > 0 && <i aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="planBody">
            <svg
              key={level}
              viewBox="0 0 380 210"
              aria-label="מפת אזורים סכמטית"
              style={{ direction: "ltr" }}
            >
              {floors[level][1].map(([id, label, x, y, d]) => (
                <g
                  key={id}
                  role="button"
                  tabIndex={0}
                  aria-label={id + " · " + (counts.get(id) || 0)}
                  aria-pressed={selected === id}
                  onClick={() => choose(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      choose(id);
                    }
                  }}
                >
                  <path d={d} data-occupied={counts.has(id)} />
                  <text x={x} y={y + 4} textAnchor="middle">
                    {label}
                  </text>
                  {counts.has(id) && (
                    <>
                      <circle cx={x} cy={y - 19} r="11" />
                      <text
                        className="badgeNum"
                        x={x}
                        y={y - 15}
                        textAnchor="middle"
                      >
                        {counts.get(id)}
                      </text>
                    </>
                  )}
                </g>
              ))}
            </svg>
            <div className="mapInfo">
              <strong>
                {selected === "אחר"
                  ? "מיקום אחר"
                  : selected || "בחירת אזור במפה"}
              </strong>
              <small>מפה סכמטית לפי השרטוטים • ללא מספרי חדרים</small>
              {selected && selected !== "אחר" && (
                <button className="primary" onClick={() => add(selected)}>
                  <Plus />
                  פתיחת תקלה באזור
                </button>
              )}
            </div>
          </div>
        </>
      )}
      <div className="regions">
        <button aria-pressed={!selected} onClick={() => select("")}>
          הכול · {tickets.length}
        </button>
        {[...new Set([...counts.keys(), ...(selected ? [selected] : [])])].map(
          (id) => (
            <button
              key={id}
              aria-pressed={selected === id}
              onClick={() => {
                const i = floors.findIndex((f) =>
                  f[1].some((z) => z[0] === id),
                );
                if (i >= 0) set(i);
                choose(id);
              }}
            >
              {id === "אחר" ? "מיקום אחר" : id} · {counts.get(id) || 0}
            </button>
          ),
        )}
      </div>
    </article>
  );
}
