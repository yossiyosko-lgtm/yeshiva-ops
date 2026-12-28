import type { KeyboardEvent } from "react";
export function arrows(selector: string) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      !["ArrowDown", "ArrowUp"].includes(event.key)
    )
      return;
    const elements = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(selector),
    ).filter((el) => !el.matches(":disabled") && el.getClientRects().length);
    const index = elements.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    const next = elements[index + (event.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
    if (next instanceof HTMLInputElement) next.select();
  };
}
