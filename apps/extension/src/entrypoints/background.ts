import { addWord, draftWords, fetchLookUp, fetchSignIn, saveWord, saveWordToNewList } from "@/lib/flumii";
import type { ExtensionMessage } from "@/lib/messages";

export default defineBackground(() => {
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
