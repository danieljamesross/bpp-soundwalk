// Each part of the page renders itself from the modules' state: whatever
// changes state calls changed(), and every part that subscribed re-renders.

const listeners: (() => void)[] = [];

export function subscribe(render: () => void) {
  listeners.push(render);
}

export function changed() {
  for (const render of listeners) render();
}

/**
 * A set of stage numbers kept in sessionStorage, so a reload doesn't replay
 * stages the walker has already reached.
 */
export function sessionSet(key: string) {
  const set = new Set<number>();
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved)) {
      for (const n of saved) if (typeof n === "number") set.add(n);
    }
  } catch {
    // Storage unavailable or unreadable: start afresh.
  }
  return {
    has: (n: number) => set.has(n),
    add(n: number) {
      set.add(n);
      try {
        sessionStorage.setItem(key, JSON.stringify([...set]));
      } catch {
        // Storage unavailable: remember for this page only.
      }
    },
  };
}

/** Stages GPS has triggered, which it won't trigger again. */
export const triggered = sessionSet("triggered");
/** Stages played to the end. */
export const played = sessionSet("played");
