import type { MouseEvent } from "react";

/** Leaves the focus, and so a phone's keyboard, in the box when a button beside it is pressed. */
export function keepFocus(event: MouseEvent) {
  event.preventDefault();
}
