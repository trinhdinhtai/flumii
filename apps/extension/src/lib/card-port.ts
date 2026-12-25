/**
 * What the card and the web page's side of the Extension tell each other. The
 * card opens the port, named by the key it was given, to every frame of its
 * tab; a web page can neither hear it nor speak on it.
 */

/** From the frames of the page to the card. */
export type ToCard =
  /** What the Learner chose, from the frame that shows the card. */
  | { type: "text"; text: string }
  /** The Learner pressed somewhere in another frame. */
  | { type: "pressed-outside" };

/** From the card to every frame: nothing of the Learner's goes here. */
export type FromCard =
  /** How tall the card would be, in pixels. */
  | { type: "height"; height: number }
  /** Closes it; `refocus` puts the focus back where it was. */
  | { type: "close"; refocus: boolean };
