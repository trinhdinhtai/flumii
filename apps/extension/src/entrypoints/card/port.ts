import type { FromCard, ToCard } from "@/lib/card-port";

/** The way from the card to the page around it. */
export type CardPort = { post(message: FromCard): void };

/**
 * Asks the frames of this tab for the text to look up, and calls `onText`
 * with it. A press in a frame other than the card's closes the card.
 */
export async function openPort(onText: (opened: { text: string; port: CardPort }) => void) {
  const key = location.hash.slice(1);
  const tab = await browser.tabs.getCurrent();
  if (!key || tab?.id === undefined) return;
  const channel = browser.tabs.connect(tab.id, { name: key });
  const port: CardPort = { post: (message) => channel.postMessage(message) };
  channel.onMessage.addListener((message: ToCard) => {
    if (message.type === "text") onText({ text: message.text, port });
    else port.post({ type: "close", refocus: false });
  });
}
