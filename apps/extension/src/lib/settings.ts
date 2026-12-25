import { storage } from "wxt/utils/storage";

/** Whether a double click on a word opens the card at once. Kept in this browser only. */
export const doubleClickLooksUp = storage.defineItem<boolean>("local:double-click-looks-up", { fallback: true });
