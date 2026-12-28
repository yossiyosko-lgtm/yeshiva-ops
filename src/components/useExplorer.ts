import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as Mouse,
  type TouchEvent as Touch,
} from "react";
import type { Tables } from "../types/database";
export type NodeItem = Tables["products"] | Tables["inventory_folders"];
type Point = { x: number; y: number };
type Source<T> = Point & { item: T };
type Press<T> = Source<T> & {
  touch: boolean;
  armed: boolean;
  moved: boolean;
  timer: number;
};
export function useExplorer<T = NodeItem>(
  move: (item: T, id: string | null) => void,
) {
  const [menu, context] = useState<Source<T>>(),
    [drag, draw] = useState<Source<T> & { over?: string }>();
  const press = useRef<Press<T> | null>(null),
    skip = useRef(false),
    latest = useRef(move);
  latest.current = move;
  const suppress = () => {
    skip.current = true;
    window.setTimeout(() => (skip.current = false), 400);
  };
  useEffect(() => {
    let frame = 0,
      point: Point | undefined,
      highlight: HTMLElement | null = null;
    function clear() {
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
      point = undefined;
      cancelAnimationFrame(frame);
      highlight?.classList.remove("dropready");
      highlight = null;
      draw(undefined);
    }
    function target(x: number, y: number) {
      return (
        document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]") ??
        null
      );
    }
    function paint() {
      const p = press.current;
      if (!p || !point || !p.moved) return;
      const { x, y } = point,
        el = target(x, y);
      if (highlight !== el) {
        highlight?.classList.remove("dropready");
        highlight = el;
        el?.classList.add("dropready");
      }
      draw({ item: p.item, x, y, over: el?.dataset.label });
      const dy = y < 68 ? -13 : y > innerHeight - 85 ? 13 : 0;
      if (dy && !el) {
        window.scrollBy(0, dy);
        frame = requestAnimationFrame(paint);
      }
    }
    function update(x: number, y: number, touch: boolean, event: Event) {
      const p = press.current;
      if (!p || p.touch !== touch) return;
      const d = Math.hypot(x - p.x, y - p.y);
      if (!p.armed) {
        if (d > 9) clear();
        return;
      }
      if (event.cancelable) event.preventDefault();
      if (!p.moved && d < 7) return;
      p.moved = true;
      point = { x, y };
      cancelAnimationFrame(frame);
      paint();
    }
    function finish(x: number, y: number, touch: boolean, event: Event) {
      const p = press.current;
      if (!p || p.touch !== touch) return;
      if (p.moved || (touch && p.armed)) {
        if (event.cancelable) event.preventDefault();
        suppress();
        if (p.moved) {
          const dest = target(x, y);
          if (dest) latest.current(p.item, dest.dataset.drop || null);
        } else context({ x, y, item: p.item });
      }
      clear();
    }
    const mm = (e: MouseEvent) => update(e.clientX, e.clientY, false, e);
    const mu = (e: MouseEvent) => finish(e.clientX, e.clientY, false, e);
    const tm = (e: TouchEvent) => {
      if (e.touches.length !== 1) return clear();
      const t = e.touches[0];
      update(t.clientX, t.clientY, true, e);
    };
    const te = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (t) finish(t.clientX, t.clientY, true, e);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clear();
        context(undefined);
      }
    };
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", mu);
    window.addEventListener("touchmove", tm, { passive: false });
    window.addEventListener("touchend", te, { passive: false });
    window.addEventListener("touchcancel", clear);
    window.addEventListener("blur", clear);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", mu);
      window.removeEventListener("touchmove", tm);
      window.removeEventListener("touchend", te);
      window.removeEventListener("touchcancel", clear);
      window.removeEventListener("blur", clear);
      window.removeEventListener("keydown", key);
      clear();
    };
  }, []);
  function start(item: T, x: number, y: number, touch: boolean) {
    if (press.current) clearTimeout(press.current.timer);
    skip.current = false;
    const p: Press<T> = {
      item,
      x,
      y,
      touch,
      armed: !touch,
      moved: false,
      timer: 0,
    };
    press.current = p;
    if (touch)
      p.timer = window.setTimeout(() => {
        p.armed = true;
        draw({ item, x, y, over: "שחרור לתפריט · הזזה להעברה" });
        navigator.vibrate?.(18);
      }, 440);
  }
  function show(item: T, e: Mouse) {
    const box = e.currentTarget.getBoundingClientRect();
    context({
      item,
      x: e.clientX || box.left + 20,
      y: e.clientY || box.bottom,
    });
  }
  function events(item: T) {
    return {
      onContextMenu: (e: Mouse) => {
        e.preventDefault();
        if (!press.current?.touch && !skip.current) show(item, e);
      },
      onMouseDown: (e: Mouse) => {
        if (
          e.button === 0 &&
          !(e.target as Element).closest("input,label,[data-action]")
        )
          start(item, e.clientX, e.clientY, false);
      },
      onTouchStart: (e: Touch) => {
        if (
          e.touches.length === 1 &&
          !(e.target as Element).closest("input,label,[data-action]")
        )
          start(item, e.touches[0].clientX, e.touches[0].clientY, true);
      },
      onClickCapture: (e: Mouse) => {
        if (skip.current) {
          e.preventDefault();
          e.stopPropagation();
          skip.current = false;
        }
      },
      onDragStart: (e: Mouse) => e.preventDefault(),
    };
  }
  return { menu, context, drag, events, showMenu: show };
}
