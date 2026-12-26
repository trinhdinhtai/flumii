/** What the web page's side of the Extension can be asked, by the Extension's own parts only. */
export type PageMessage =
  /** Which site the tab is on. Asked of the page itself, it takes no permission to read the addresses of tabs. */
  | { type: "site" }
  /** Shows the card for `text`, chosen in this frame, where the Learner asked for its menu. */
  | { type: "look-up-chosen"; text: string };

/** The site a tab is on, which stays in the browser. */
export type Site = {
  /** As in "vi.wikipedia.org". */
  host: string;
  /** Why the button never shows there; null where it does. */
  without: "flumii" | "pdf" | null;
};

/** Shows the card for `text`, chosen in a frame of a tab; whether that could be done. */
export async function showCardIn(tabId: number, frameId: number, text: string): Promise<boolean> {
  const message: PageMessage = { type: "look-up-chosen", text };
  return (await browser.tabs.sendMessage<PageMessage, boolean | undefined>(tabId, message, { frameId })) ?? false;
}

/** The site of the tab the Learner is on; null where the Extension does not run, as on the browser's own pages. */
export async function currentSite(): Promise<Site | null> {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const message: PageMessage = { type: "site" };
    // The page itself, not a frame in it.
    return (await browser.tabs.sendMessage<PageMessage, Site | undefined>(tab.id!, message, { frameId: 0 })) ?? null;
  } catch {
    return null;
  }
}
