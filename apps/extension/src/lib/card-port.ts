/**
 * What the card and the web page's side of the Extension tell each other. The
 * card opens the port, named by the key it was given, to every frame of its
 * tab; a web page can neither hear it nor speak on it.
 */

/** The text the Learner chose on a page, or typed in the toolbar popup, and what is around it, which goes to Flumii only in a Word they save. */
export type Chosen = {
  text: string;
  /** What stands before the text on its line; null when it was not read off a page. */
  before: string | null;
  /** The sentence the text is in; null when there is none to be found. */
  sentence: string | null;
};

/** From the frames of the page to the card. */
export type ToCard =
  /** What the Learner chose, from the frame that shows the card, and whether the card has the `focus`. */
  | ({ type: "text"; focus: boolean } & Chosen)
  /** The Learner pressed somewhere in another frame. */
  | { type: "pressed-outside" };

/** From the card to every frame: nothing of the Learner's goes here. */
export type FromCard =
  /** How tall the card would be, in pixels. */
  | { type: "height"; height: number }
  /** Closes it; `refocus` puts the focus back where it was. */
  | { type: "close"; refocus: boolean };
