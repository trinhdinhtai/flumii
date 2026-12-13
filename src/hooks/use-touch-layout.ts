import { useSyncExternalStore } from "react";

/** Phones and tablets held upright: below Tailwind's lg breakpoint. */
const TOUCH_QUERY = "(max-width: 1023px)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(TOUCH_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * Whether the screen is a phone's or an upright tablet's, where a choice
 * rises from the bottom in a drawer, within reach of a thumb. The server
 * renders the dialog; nothing is open until a click, so the swap after
 * hydration is not seen.
 */
export function useTouchLayout() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(TOUCH_QUERY).matches,
    () => false,
  );
}
