import { fetchLookUp, fetchSignIn } from "@/lib/flumii";
import type { ExtensionMessage } from "@/lib/messages";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    // Only the Extension's own pages: what runs in a web page gets nothing of the Learner's.
    if (!sender.url?.startsWith(browser.runtime.getURL("/"))) return;
    switch (message?.type) {
      case "sign-in":
        void fetchSignIn().then(sendResponse);
        return true; // the answer comes later
      case "look-up":
        void fetchLookUp(String(message.text)).then(sendResponse);
        return true;
    }
  });
});
