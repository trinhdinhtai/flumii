import { fetchSignIn } from "@/lib/flumii";
import type { ExtensionMessage } from "@/lib/messages";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    if (message?.type !== "sign-in") return;
    void fetchSignIn().then(sendResponse);
    return true; // the answer comes later
  });
});
