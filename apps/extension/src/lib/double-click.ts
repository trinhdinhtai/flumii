type Point = Pick<MouseEvent, "clientX" | "clientY">;

/** The release of a mouse button; `detail` counts the clicks in a row it ends. */
export type Release = Pick<MouseEvent, "button" | "detail" | "shiftKey"> & Point;

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/** How far a hand may move the mouse within a click, in pixels. */
const SHAKE = 4;

/**
 * Whether `release` ends a double click on the one word `text`, drawn in `box`:
 * not a selection the Learner went on to make longer by dragging or with Shift,
 * nor one the page made elsewhere, as its button that copies a code does.
 */
export function isWordDoubleClicked(release: Release, pressedAt: Point, text: string, box: Box): boolean {
  if (release.button !== 0 || release.detail !== 2 || release.shiftKey) return false;
  const moved = Math.hypot(release.clientX - pressedAt.clientX, release.clientY - pressedAt.clientY);
  if (moved > SHAKE || text.includes(" ")) return false;
  // The space between lines belongs to the word too.
  const slack = (box.bottom - box.top) / 2;
  const { clientX: x, clientY: y } = pressedAt;
  return x >= box.left - slack && x <= box.right + slack && y >= box.top - slack && y <= box.bottom + slack;
}
