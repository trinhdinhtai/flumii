import styles from "./floating.css?inline";
import { modalAround, type Place } from "./place";

/** Between the text and what floats beside it. */
const GAP = 6;
/** Between what floats and the edges of the window. */
const EDGE = 8;

export type Floating = {
  /** The element in the page that holds it, all the page sees of it. */
  host: HTMLElement;
  /** Sets how tall the content would be; it gets less where there is no room. */
  setHeight(height: number): void;
  remove(): void;
};

/**
 * Shows `content`, `width` by `height` pixels, beside `place`, over all of the
 * page, and keeps it there as the page scrolls. The page's own code and CSS do
 * not reach it. It keeps to the side of the text where `roomFor` pixels fit,
 * below when both do, starting where the text does (`align`) or after its end.
 * A screen reader is told the `hint`.
 */
export function float(
  content: HTMLElement,
  place: Place,
  { align, width, height, roomFor = height, hint }: {
    align: "start" | "end";
    width: number;
    height: number;
    roomFor?: number;
    hint?: string;
  },
): Floating {
  const host = document.createElement("flumii-tra-tu");
  // In the top layer, over any z-index and out of any overflow or transform.
  host.popover = "manual";
  const root = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [sheet];
  root.append(content);
  if (hint) {
    const status = document.createElement("span");
    status.role = "status";
    root.append(status);
    // Said only when it changes after it is there.
    setTimeout(() => (status.textContent = hint), 100);
  }

  let below = true;
  let room = roomFor;

  /** Chooses the side and how tall the content may be there. */
  function settle() {
    const { text } = place.boxes();
    const spaceBelow = host.clientHeight - text.bottom - GAP - EDGE;
    const spaceAbove = text.top - GAP - EDGE;
    below = spaceBelow >= roomFor || spaceBelow >= spaceAbove;
    // A small frame may have room on neither side: over the text, then.
    const most = host.clientHeight - 2 * EDGE;
    room = Math.min(most, Math.max(below ? spaceBelow : spaceAbove, Math.min(roomFor, most)));
    follow();
  }

  /** Puts the content beside the text, wherever the page has scrolled it. */
  function follow() {
    const { text, end } = place.boxes();
    const fits = { width: Math.min(width, host.clientWidth - 2 * EDGE), height: Math.min(height, room) };
    // Moves off with its text, but starts within the window.
    const inSight = text.bottom > 0 && text.top < host.clientHeight;
    const top = below ? text.bottom + GAP : text.top - GAP - fits.height;
    const lowest = host.clientHeight - EDGE - fits.height;
    const left = Math.min(align === "end" ? end.right + GAP : text.left, host.clientWidth - EDGE - fits.width);
    content.style.width = `${fits.width}px`;
    content.style.height = `${fits.height}px`;
    content.style.top = `${inSight ? Math.max(EDGE, Math.min(top, lowest)) : top}px`;
    content.style.left = `${Math.max(EDGE, left)}px`;
  }

  // What is outside a modal dialog cannot be pressed, not even in the top layer.
  (modalAround(place.element) ?? document.documentElement).append(host);
  host.showPopover();
  settle();
  // Captured, as scrolling within the page does not bubble.
  window.addEventListener("scroll", follow, { capture: true, passive: true });
  window.addEventListener("resize", settle);

  return {
    host,
    setHeight(wanted) {
      height = wanted;
      follow();
    },
    remove() {
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", settle);
      host.remove();
    },
  };
}
