import icon from "../../../../web/src/app/icon.svg?raw";
import type { Chosen, FromCard, ToCard } from "@/lib/card-port";
import { float, type Floating } from "./floating";
import { tabFrom, type Place } from "./place";
import { readSelection, type Selected } from "./selection";

const BUTTON_SIZE = 30;
const CARD = { width: 352, height: 160, roomFor: 360 };

/**
 * What the Extension runs in a web page: it reads the text the Learner
 * chose, shows a button beside it, and once that is pressed the card, whose
 * insides the page cannot read (ADR 0017), with the sentence the text is in. It asks Flumii for nothing.
 */
export default defineContentScript({
  matches: ["*://*/*"],
  allFrames: true,
  matchOriginAsFallback: true,
  // Before the page's own code, which could keep the events for itself.
  runAt: "document_start",
  // Told to the page's code, it would give the Extension away.
  noScriptStartedPostMessage: true,
  main(ctx) {
    let button: { floating: Floating; element: HTMLButtonElement; place: Place } | null = null;
    let card: { floating: Floating; key: string; chosen: Chosen } | null = null;
    /** What had the focus before the button or the card took it, and where the text is. */
    let left: { focused: Element | null; place: Place } | null = null;
    /** Whether the selection changed since the button was last offered for it. */
    let changed = false;

    function hideButton() {
      button?.floating.remove();
      button = null;
    }

    function closeCard(refocus: boolean) {
      card?.floating.remove();
      card = null;
      if (refocus) giveFocusBack();
    }

    function giveFocusBack() {
      if (!left) return;
      const { focused, place } = left;
      if (focused instanceof HTMLElement && focused !== document.body) focused.focus({ preventScroll: true });
      else tabFrom(place.element);
      left = null;
    }

    /** Whether the focus is in what `floating` shows, itself perhaps within a shadow tree. */
    const hasFocus = (floating: Floating) => floating.host.matches(":focus-within");

    function showButton(selected: Selected) {
      hideButton();
      const element = document.createElement("button");
      element.type = "button";
      element.ariaLabel = `Tra “${selected.text}” bằng Flumii`;
      element.innerHTML = icon;
      // Keeps the text chosen while the button is pressed.
      element.addEventListener("mousedown", (event) => event.preventDefault());
      element.addEventListener("click", (event) => {
        // Only a press of the Learner's own, not one made by the page's code.
        if (event.isTrusted) showCard(selected);
      });
      const size = { width: BUTTON_SIZE, height: BUTTON_SIZE };
      const hint = `Nhấn Tab để tra “${selected.text}” bằng Flumii`;
      const floating = float(element, selected.place, { align: "end", ...size, hint });
      button = { floating, element, place: selected.place };
    }

    function showCard({ place, read }: Selected) {
      if (!button || !hasFocus(button.floating)) left = { focused: document.activeElement, place };
      hideButton();
      const frame = document.createElement("iframe");
      // The card asks for the text by this key, which nothing else knows.
      const key = crypto.randomUUID();
      frame.src = `${browser.runtime.getURL("/card.html")}#${key}`;
      frame.title = "Tra từ bằng Flumii";
      // Without it, a page that asks this of its frames (COEP) gets no card.
      frame.setAttribute("credentialless", "");
      const floating = float(frame, place, { align: "start", ...CARD });
      card = { floating, key, chosen: read() };
      frame.focus();
    }

    // A card, in this frame or another of the tab: see card-port.
    browser.runtime.onConnect.addListener((port) => {
      const tell = (message: ToCard) => port.postMessage(message);
      if (port.name === card?.key) {
        const { floating, chosen } = card;
        port.onMessage.addListener((message: FromCard) => {
          if (card?.floating !== floating) return;
          if (message.type === "height") floating.setHeight(message.height);
          else closeCard(message.refocus);
        });
        tell({ type: "text", ...chosen });
        return;
      }
      const pressed = (event: Event) => {
        if (event.isTrusted) tell({ type: "pressed-outside" });
      };
      window.addEventListener("pointerdown", pressed, { capture: true });
      port.onDisconnect.addListener(() => window.removeEventListener("pointerdown", pressed, { capture: true }));
    });

    // Flumii has the Dictionary itself, and a sandboxed frame cannot run the card.
    if (window.origin === __FLUMII_ORIGIN__ || window.origin === "null") return;

    ctx.addEventListener(document, "selectionchange", () => {
      changed = true;
      hideButton();
    });

    /** Offers the button once the Learner has let go of the mouse or the key. */
    function offer(event: Event) {
      const [target] = event.composedPath();
      if (!event.isTrusted) return;
      // A press on the text chosen clears it only after this event.
      ctx.setTimeout(() => {
        if (!changed || card) return;
        changed = false;
        const selected = readSelection(target);
        if (selected) showButton(selected);
      }, 0);
    }
    ctx.addEventListener(window, "mouseup", offer, { capture: true });
    ctx.addEventListener(window, "keyup", offer, { capture: true });

    ctx.addEventListener(
      window,
      "pointerdown",
      (event) => {
        if (event.isTrusted && card && !event.composedPath().includes(card.floating.host)) closeCard(false);
      },
      { capture: true },
    );

    ctx.addEventListener(
      window,
      "keydown",
      (event) => {
        if (!event.isTrusted) return;
        const onButton = button !== null && hasFocus(button.floating);
        if (event.key === "Escape" && (onButton || card)) {
          // The page's own Escape, such as closing its dialog, waits for the next one.
          event.preventDefault();
          event.stopImmediatePropagation();
          hideButton();
          closeCard(true);
        } else if (event.key === "Escape") {
          hideButton();
        } else if (event.key === "Tab" && button && !onButton && !event.shiftKey) {
          // The button comes right after its text, though it is at the end of the page.
          event.preventDefault();
          event.stopImmediatePropagation();
          left = { focused: document.activeElement, place: button.place };
          button.element.focus();
        } else if (event.key === "Tab" && onButton) {
          // On from where the Learner was, by the browser's own Tab.
          hideButton();
          giveFocusBack();
        }
      },
      { capture: true },
    );

    ctx.onInvalidated(() => {
      hideButton();
      closeCard(false);
    });
  },
});
