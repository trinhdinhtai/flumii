import { storage } from "wxt/utils/storage";

/**
 * What the toolbar popup looks up as it opens, for where no card can be shown;
 * gone with the browser session. Not for the page's side of the Extension: the
 * browser keeps this storage from it, and even to import this is an error there.
 */
export const textForPopup = storage.defineItem<string>("session:popup-looks-up");
