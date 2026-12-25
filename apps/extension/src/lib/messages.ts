import type { LookUp, SignIn } from "./flumii";

/** Everything the service worker can be asked. */
export type ExtensionMessage =
  | { type: "sign-in" }
  /** What the Dictionary has for `text`, as the page writes it. */
  | { type: "look-up"; text: string };

/** What the service worker answers to each. */
type Answers = {
  "sign-in": SignIn;
  "look-up": LookUp;
};

/** Asks the service worker, the only part that talks to Flumii (ADR 0017). */
export function ask<M extends ExtensionMessage>(message: M): Promise<Answers[M["type"]]> {
  return browser.runtime.sendMessage(message);
}
