import { textToLookUp } from "@/lib/selected-text";
import type { Chosen } from "@/lib/card-port";
import { readAround } from "./around";
import { placeAt, placeOf, type Place } from "./place";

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

/** What is chosen in the tree that `target` of an event is in. */
function selectionAt(target: EventTarget | null): Selection | null {
  const root = target instanceof Node ? target.getRootNode() : document;
  // Chromium reads what is chosen in a shadow tree only from its root.
  const reader = root as { getSelection?: () => Selection | null };
  const selection = reader.getSelection?.() ?? document.getSelection();
  return !selection || selection.isCollapsed || selection.rangeCount === 0 ? null : selection;
}

/**
 * What the Learner chose in the tree that `target` of the event is in; null
 * when there is nothing to look up, or it is in a field or an editor.
 */
export function readSelection(target: EventTarget | null): Selected | null {
  const selection = selectionAt(target);
  if (!selection) return null;
  // A field's own selection is reported around it, so the focus tells.
  if (document.designMode === "on" || isEdited(focused())) return null;
  if (isEdited(selection.anchorNode) || isEdited(selection.focusNode)) return null;
  const text = textToLookUp(selection.toString());
  return text === null ? null : selectedIn(selection, text);
}

function selectedIn(selection: Selection, text: string): Selected {
  // A copy, as the page's own selection goes on changing.
  const range = selection.getRangeAt(0).cloneRange();
  return { text, place: placeOf(range), read: () => readAround(range, text) };
}

/** Where the Learner asked for the menu of a text. */
export type MenuSpot = { target: EventTarget | null; x: number; y: number };

/**
 * What the Learner chose and asked to look up from the menu, where they asked
 * for it: `chosen`, as the browser gives it. They may do so in an editor and
 * in a field, whose text the page has no box for, and with any text: the card
 * tells when it cannot be looked up.
 */
export function readChosen(chosen: string, { target, x, y }: MenuSpot): Selected {
  const text = textToLookUp(chosen);
  const selection = selectionAt(target);
  if (text !== null && selection && textToLookUp(selection.toString()) === text) {
    const selected = selectedIn(selection, text);
    const { width, height } = selected.place.boxes().text;
    // Without a box it is in a field, where the selection is reported around it.
    if (width > 0 && height > 0 && !focused()?.matches("input, textarea")) return selected;
  }
  const element = target instanceof Element ? target : document.documentElement;
  const asIs = text ?? chosen;
  return { text: asIs, place: placeAt(element, x, y), read: () => ({ text: asIs, before: null, sentence: null }) };
}
