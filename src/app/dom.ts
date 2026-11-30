/** The element matching `selector`, which the page must have. */
export function $<T extends HTMLElement = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

/** Every element matching `selector`. */
export const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];

/** Wide screens show the stage list beside the map. Keep in step with app.css. */
export const WIDE = matchMedia(
  "(min-width: 900px), (orientation: landscape) and (min-width: 640px)",
);

/** Reads `text` out to screen readers. */
export function announce(text: string) {
  const announcer = $("#announcer");
  // Clearing first makes a repeat of the same message announce again.
  announcer.textContent = "";
  requestAnimationFrame(() => {
    announcer.textContent = text;
  });
}

/** Runs `action` on a click, or on Enter or Space when focused. */
export function onActivate(element: Element, action: () => void) {
  element.addEventListener("click", action);
  element.addEventListener("keydown", (event) => {
    const { key } = event as KeyboardEvent;
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      action();
    }
  });
}

/** Runs `action` on a horizontal swipe across `element`. */
export function onSwipe(element: HTMLElement, action: () => void) {
  let start: { x: number; y: number } | null = null;
  element.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );
  element.addEventListener(
    "touchend",
    (event) => {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) action();
    },
    { passive: true },
  );
}
