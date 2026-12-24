/** The nearest box around `el` that scrolls, or the page itself. */
function scrollParent(el: HTMLElement): Element {
  for (let at = el.parentElement; at; at = at.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.scrollingElement ?? document.documentElement;
}

/**
 * Calls `update` with what scrolls around `el`, now and at most once a frame
 * as it scrolls or the window changes size. The Learner's pages scroll in
 * the frame's panel on wide screens and in the window on phones, so what
 * scrolls is looked up each time. Returns how to stop.
 */
export function watchScroll(el: HTMLElement, update: (scroller: Element) => void): () => void {
  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => update(scrollParent(el)));
  };
  schedule();
  // Scroll events of a box do not bubble, but they can be captured on the way down.
  document.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", schedule);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("scroll", schedule, { capture: true });
    window.removeEventListener("resize", schedule);
  };
}
