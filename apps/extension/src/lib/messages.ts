import type { LookUp, Saving, SavingToNewList, SignIn } from "./flumii";

/** Everything the service worker can be asked. */
export type ExtensionMessage =
  | { type: "sign-in" }
  /** What the Dictionary has for `text`, as the page writes it. */
  | { type: "look-up"; text: string }
  /** Saves a Word to a list, or takes it out with `saved` false. */
  | { type: "save-word"; wordId: string; listId: string; saved: boolean }
  /** Makes a list named `name` and saves a Word to it. */
  | { type: "save-word-to-new-list"; wordId: string; name: string };

/** What the service worker answers to each. */
type Answers = {
  "sign-in": SignIn;
  "look-up": LookUp;
  "save-word": Saving;
  "save-word-to-new-list": SavingToNewList;
};

/** Asks the service worker, the only part that talks to Flumii (ADR 0017). */
export function ask<M extends ExtensionMessage>(message: M): Promise<Answers[M["type"]]> {
  return browser.runtime.sendMessage(message);
}
