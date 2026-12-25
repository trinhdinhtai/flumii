import type { SignIn } from "./flumii";

/** Everything the service worker can be asked, and what it answers. */
type Messages = {
  "sign-in": SignIn;
};

export type ExtensionMessage = { type: keyof Messages };

/** Asks the service worker, the only part that talks to Flumii (ADR 0017). */
export function ask<T extends keyof Messages>(type: T): Promise<Messages[T]> {
  return browser.runtime.sendMessage({ type } satisfies ExtensionMessage);
}
