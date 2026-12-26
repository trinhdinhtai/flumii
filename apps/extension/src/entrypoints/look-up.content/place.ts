/** Where a text is on the page, wherever the page moves it. */
export type Place = {
  /** Its box, and the box of its last line, in the window; the last known once it is gone. */
  boxes(): { text: DOMRect; end: DOMRect };
  /** The element it is in. */
  element: Element;
};

export function placeOf(range: Range): Place {
  const read = () => {
    const text = range.getBoundingClientRect();
    return { text, end: [...range.getClientRects()].findLast((rect) => rect.width > 0) ?? text };
  };
  let last = read();
  const ancestor = range.commonAncestorContainer;
  return {
    boxes() {
      const now = read();
      // Gone or hidden, as when the page closes the popup it was in.
      if (now.text.width > 0 || now.text.height > 0) last = now;
      return last;
    },
    element: ancestor instanceof Element ? ancestor : (ancestor.parentElement ?? document.documentElement),
  };
}

/** The spot at `x`, `y` of the window, for a text whose box the page does not tell. It moves as `element` does. */
export function placeAt(element: Element, x: number, y: number): Place {
  const from = element.getBoundingClientRect();
  return {
    boxes() {
      const now = element.getBoundingClientRect();
      const spot = new DOMRect(x + now.left - from.left, y + now.top - from.top, 0, 0);
      return { text: spot, end: spot };
    },
    element,
  };
}

/** The modal dialog that `element` is in, through any shadow trees between. */
export function modalAround(element: Element): Element | null {
  for (let at: Element | null = element; at; ) {
    if (at.matches("dialog:modal")) return at;
    // As it is drawn: into the slot that shows it, out of the shadow tree it ends.
    const parent: Node | null = at.assignedSlot ?? at.parentNode;
    at = parent instanceof ShadowRoot ? parent.host : parent instanceof Element ? parent : null;
  }
  return null;
}

/**
 * Makes the next Tab go on from `element`. A page has no other way to say so
 * than the focus: given for a moment, even to what does not take it.
 */
export function tabFrom(element: Element) {
  if (!(element instanceof HTMLElement)) return;
  const takesFocus = element.hasAttribute("tabindex");
  if (!takesFocus) element.tabIndex = -1;
  element.focus({ preventScroll: true });
  element.blur();
  if (!takesFocus) element.removeAttribute("tabindex");
}
