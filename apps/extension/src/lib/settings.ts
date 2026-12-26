import { storage } from "wxt/utils/storage";

/** Whether a double click on a word opens the card at once. Kept in this browser only. */
export const doubleClickLooksUp = storage.defineItem<boolean>("local:double-click-looks-up", { fallback: true });

/** Whether the button shows on the site at `host`, on all of its pages. Kept in this browser only. */
export const buttonShowsOn = (host: string) =>
  storage.defineItem<boolean>(`local:button-shows-on:${host}`, { fallback: true });
