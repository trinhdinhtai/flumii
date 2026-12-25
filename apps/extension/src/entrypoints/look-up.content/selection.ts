import { textToLookUp } from "@/lib/selected-text";
import type { Chosen } from "@/lib/card-port";
import { readAround } from "./around";
import { placeOf, type Place } from "./place";

/** What the Learner chose on the page: the text to look up, where it is, and all the card needs of it when asked. */
export type Selected = { text: string; place: Place; read: () => Chosen };

const TEXT_FIELD = "input, textarea, select, [role=textbox], [role=searchbox], [role=combobox]";

/** The element with the focus, in whatever open shadow tree it is. */
function focused(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/** Whether `node` is of text the Learner can edit. */
function isEdited(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement;
  if (!element) return false;
  return (element as HTMLElement).isContentEditable || element.closest(TEXT_FIELD) !== null;
}

/**
 * What the Learner chose in the tree that `target` of the event is in; null
 * when there is nothing to look up, or it is in a field or an editor.
 */
export function readSelection(target: EventTarget | null): Selected | null {
  const root = target instanceof Node ? target.getRootNode() : document;
  // Chromium reads what is chosen in a shadow tree only from its root.
  const reader = root as { getSelection?: () => Selection | null };
  const selection = reader.getSelection?.() ?? document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  // A field's own selection is reported around it, so the focus tells.
  if (document.designMode === "on" || isEdited(focused())) return null;
  if (isEdited(selection.anchorNode) || isEdited(selection.focusNode)) return null;
  const text = textToLookUp(selection.toString());
  if (text === null) return null;
  // A copy, as the page's own selection goes on changing.
  const range = selection.getRangeAt(0).cloneRange();
  return { text, place: placeOf(range), read: () => readAround(range, text) };
}
