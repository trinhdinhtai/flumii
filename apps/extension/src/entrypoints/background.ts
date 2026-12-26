import { addWord, draftWords, fetchLookUp, fetchSignIn, saveWord, saveWordToNewList } from "@/lib/flumii";
import type { ExtensionMessage } from "@/lib/messages";
import { showCardIn } from "@/lib/page-messages";
import { textForPopup } from "@/lib/text-for-popup";

/** Looks up `text`, chosen in a frame of `tab`: beside it, or in the toolbar popup where that cannot be, as in a PDF. */
async function lookUpChosen(text: string, tabId: number, frameId: number) {
  if (await showCardIn(tabId, frameId, text).catch(() => false)) return;
  await textForPopup.setValue(text);
  // Left for a later opening, it would be a surprise.
  await browser.action.openPopup().catch(() => textForPopup.removeValue());
}

export default defineBackground(() => {
  // The browser keeps the menu until the next version.
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({ id: "look-up", title: "Tra “%s” bằng Flumii", contexts: ["selection"] });
  });
  browser.contextMenus.onClicked.addListener(({ selectionText, frameId }, tab) => {
    if (selectionText) void lookUpChosen(selectionText, tab?.id ?? -1, frameId ?? 0);
  });

  browser.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    // Only the Extension's own pages: what runs in a web page gets nothing of the Learner's and changes nothing.
    if (!sender.url?.startsWith(browser.runtime.getURL("/"))) return;
    switch (message?.type) {
      case "sign-in":
        void fetchSignIn().then(sendResponse);
        return true; // the answer comes later
      case "look-up":
        void fetchLookUp(String(message.text)).then(sendResponse);
        return true;
      case "save-word":
        void saveWord(message.wordId, message.listId, message.saved).then(sendResponse);
        return true;
      case "save-word-to-new-list":
        void saveWordToNewList(message.wordId, message.name).then(sendResponse);
        return true;
      case "add-word":
        void addWord(message.listId, message.word).then(sendResponse);
        return true;
      case "draft-words":
        void draftWords(String(message.term)).then(sendResponse);
        return true;
    }
  });
});
