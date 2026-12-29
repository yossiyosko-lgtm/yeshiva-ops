import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Copy, X } from "lucide-react";
type Point = { x: number; y: number };
function rect(a: Point, b: Point) {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
const row = (el: EventTarget) =>
  (el as HTMLElement).closest<HTMLElement>("[data-pick]");
const excluded =
  "input,textarea,label,select,a,button:not(.noteContent,.row,.filename),dialog,.batchbar,[contenteditable]";
export default function Selection({
  children,
  actions,
  value,
  onChange,
  explorer = false,
}: {
  children: ReactNode;
  actions?: (ids: string[], clear: () => void) => ReactNode;
  value?: string[];
  onChange?: (ids: string[]) => void;
  explorer?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null),
    press = useRef<
      | {
          start: Point;
          id?: string;
          touch: boolean;
          time: number;
          add: boolean;
        }
      | undefined
    >(undefined),
    skip = useRef(false);
  const [local, set] = useState<string[]>([]),
    [box, draw] = useState<ReturnType<typeof rect>>(),
    [message, notify] = useState("");
  const ids = value ?? local,
    pick = onChange ?? set;
  const nodes = () =>
    Array.from(
      root.current?.querySelectorAll<HTMLElement>("[data-pick]") || [],
    );
  function clear() {
    pick([]);
    notify("");
  }
  function toggle(id: string) {
    pick(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
    notify("");
  }
  useLayoutEffect(() => {
    const els = nodes();
    const keep = ids.filter((id) => els.some((n) => n.dataset.pick === id));
    if (keep.length !== ids.length) pick(keep);
    for (const el of els)
      el.classList.toggle("batchpicked", keep.includes(el.dataset.pick!));
  });
  async function copy() {
    const text = nodes()
      .filter((n) => ids.includes(n.dataset.pick!))
      .map((n) => n.dataset.summary || n.innerText)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      notify("הועתק");
    } catch {
      notify("העתקה אינה זמינה בדפדפן הזה");
    }
  }
  return (
    <div
      className="batchscope"
      ref={root}
      onPointerDownCapture={(e) => {
        skip.current = false;
        if (
          e.button !== 0 ||
          (e.target as Element).closest(excluded) ||
          !root.current?.contains(e.target as Node)
        )
          return;
        const item = row(e.target);
        if (explorer && item) return;
        if (e.pointerType !== "mouse" && !item) return;
        press.current = {
          start: { x: e.clientX, y: e.clientY },
          id: item?.dataset.pick,
          touch: e.pointerType !== "mouse",
          time: Date.now(),
          add: e.ctrlKey || e.metaKey,
        };
        if (e.pointerType === "mouse" && e.target instanceof Element)
          e.target.setPointerCapture(e.pointerId);
      }}
      onPointerMoveCapture={(e) => {
        const p = press.current;
        if (!p) return;
        const r = rect(p.start, { x: e.clientX, y: e.clientY });
        if (r.width + r.height > 10) {
          if (p.touch) press.current = undefined;
          else draw(r);
        }
      }}
      onPointerCancelCapture={() => {
        press.current = undefined;
        draw(undefined);
      }}
      onPointerUpCapture={(e) => {
        const p = press.current;
        press.current = undefined;
        if (!p) return;
        if (box && !p.touch) {
          const r = rect(p.start, { x: e.clientX, y: e.clientY });
          const hits = nodes()
            .filter((n) => {
              const b = n.getBoundingClientRect();
              return (
                b.left <= r.left + r.width &&
                b.right >= r.left &&
                b.top <= r.top + r.height &&
                b.bottom >= r.top
              );
            })
            .map((n) => n.dataset.pick!);
          pick(p.add ? [...new Set([...ids, ...hits])] : hits);
          draw(undefined);
          skip.current = true;
        } else if (
          p.id &&
          (p.add || ids.length || Date.now() - p.time >= 430)
        ) {
          toggle(p.id);
          skip.current = true;
        }
      }}
      onClickCapture={(e) => {
        if (skip.current && e.detail) {
          skip.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onContextMenu={(e) => {
        if (press.current?.touch) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !(e.target as Element).closest("dialog"))
          clear();
      }}
    >
      {box && <div className="marquee" style={box} />}
      {!!ids.length && (
        <div className="batchbar">
          <strong>{ids.length} נבחרו</strong>
          {actions?.(ids, clear)}
          <button
            type="button"
            onClick={() => pick(nodes().map((n) => n.dataset.pick!))}
          >
            בחירת הכול
          </button>
          <button type="button" onClick={copy}>
            <Copy />
            {message || "העתקה"}
          </button>
          <button type="button" aria-label="ניקוי בחירה" onClick={clear}>
            <X />
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
