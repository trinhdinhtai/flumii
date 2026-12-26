import icon from "../../../../web/src/app/icon.svg?raw";
import type { Chosen, FromCard, ToCard } from "@/lib/card-port";
import { isWordDoubleClicked } from "@/lib/double-click";
import type { PageMessage, Site } from "@/lib/page-messages";
import { buttonShowsOn, doubleClickLooksUp } from "@/lib/settings";
import { float, type Floating } from "./floating";
import { tabFrom, type Place } from "./place";
import { readChosen, readSelection, type MenuSpot, type Selected } from "./selection";

const BUTTON_SIZE = 30;
const CARD = { width: 352, height: 160, roomFor: 360 };
/** How long the card waits for a third click, which chooses the paragraph instead, in milliseconds. */
const THIRD_CLICK = 300;

/** The site the tab is on: a frame goes by the page it is in, the one the Learner sees the address of. */
function siteHost(): string {
  const origin = [...location.ancestorOrigins].at(-1) ?? window.origin;
  // "null" when that page is sandboxed.
  return URL.canParse(origin) ? new URL(origin).host : "";
}

/**
 * What the Extension runs in a web page: it reads the text the Learner
 * chose, shows a button beside it, and once that is pressed the card, whose
 * insides the page cannot read (ADR 0017), with the sentence the text is in. A
 * double click on a word shows the card at once. Neither happens on a site where
 * the Learner turned the button off. It asks Flumii for nothing.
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
    let card: { floating: Floating; frame: HTMLIFrameElement; key: string; chosen: Chosen; place: Place } | null = null;
    /** What had the focus before the button or the card took it, and where the text is. */
    let left: { focused: Element | null; place: Place } | null = null;
    /** Whether the selection changed since the button was last offered for it. */
    let changed = false;
    /** Where the mouse was last pressed. */
    let pressedAt = { clientX: 0, clientY: 0 };
    /** Stands for the button or the card about to show; anything else done meanwhile clears it. */
    let pending: symbol | null = null;
    /** Where the Learner last asked for the menu of the right mouse button. */
    let menuSpot: MenuSpot = { target: null, x: 0, y: 0 };
    /** Reads the selection a moment after a release. */
    let readingTimer: number | undefined;

    function hideButton() {
      button?.floating.remove();
      button = null;
    }

    function closeCard(refocus: boolean) {
      // One opened by a double click may never have had it.
      const hadFocus = card !== null && hasFocus(card.floating);
      card?.floating.remove();
      card = null;
      if (refocus && hadFocus) giveFocusBack();
    }

    function giveFocusBack() {
      if (!left) return;
      const { focused, place } = left;
      if (focused instanceof HTMLElement && focused !== document.body) focused.focus({ preventScroll: true });
      else tabFrom(place.element);
      left = null;
    }

    /** Has the Tab of `event` go to `element`, shown beside the text at `place`. */
    function enter(event: KeyboardEvent, element: HTMLElement, place: Place) {
      event.preventDefault();
      event.stopImmediatePropagation();
      left = { focused: document.activeElement, place };
      element.focus();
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
        if (event.isTrusted) showCard(selected, { focus: true });
      });
      const size = { width: BUTTON_SIZE, height: BUTTON_SIZE };
      const hint = `Nhấn Tab để tra “${selected.text}” bằng Flumii`;
      const floating = float(element, selected.place, { align: "end", ...size, hint });
      button = { floating, element, place: selected.place };
    }

    /** Without `focus` the page keeps it, so that Ctrl+C still copies the text, and Tab goes to the card. */
    function showCard({ text, place, read }: Selected, { focus }: { focus: boolean }) {
      if (!button || !hasFocus(button.floating)) left = { focused: document.activeElement, place };
      hideButton();
      const frame = document.createElement("iframe");
      // The card asks for the text by this key, which nothing else knows. Not
      // from randomUUID, which a page without HTTPS does not have.
      const key = crypto.getRandomValues(new Uint32Array(4)).join("-");
      frame.src = `${browser.runtime.getURL("/card.html")}#${key}`;
      frame.title = "Tra từ bằng Flumii";
      // Without it, a page that asks this of its frames (COEP) gets no card.
      frame.setAttribute("credentialless", "");
      const hint = focus ? undefined : `Nhấn Tab để vào thẻ tra “${text}”`;
      const floating = float(frame, place, { align: "start", ...CARD, hint });
      card = { floating, frame, key, chosen: read(), place };
      if (focus) frame.focus();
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
        tell({ type: "text", ...chosen, focus: hasFocus(floating) });
        return;
      }
      const pressed = (event: Event) => {
        if (event.isTrusted) tell({ type: "pressed-outside" });
      };
      window.addEventListener("pointerdown", pressed, { capture: true });
      port.onDisconnect.addListener(() => window.removeEventListener("pointerdown", pressed, { capture: true }));
    });

    // A sandboxed frame cannot run the card.
    if (window.origin === "null") return;

    ctx.addEventListener(
      window,
      "contextmenu",
      (event) => {
        if (event.isTrusted) menuSpot = { target: event.composedPath()[0], x: event.clientX, y: event.clientY };
      },
      { capture: true },
    );

    // Only the Extension's own parts can ask: the page's code has no way to.
    browser.runtime.onMessage.addListener(
      (message: PageMessage, _sender, sendResponse: (answer: Site | boolean) => void) => {
        const isPdf = document.contentType === "application/pdf";
        if (message.type === "site") {
          const without = window.origin === __FLUMII_ORIGIN__ ? "flumii" : isPdf ? "pdf" : null;
          sendResponse({ host: siteHost(), without });
        } else if (message.type === "look-up-chosen") {
          if (!isPdf) {
            pending = null;
            closeCard(false);
            showCard(readChosen(message.text, menuSpot), { focus: true });
            // No button for the same text once the card is closed.
            changed = false;
          }
          sendResponse(!isPdf);
        }
      },
    );

    ctx.addEventListener(
      window,
      "pointerdown",
      (event) => {
        if (!event.isTrusted) return;
        pressedAt = { clientX: event.clientX, clientY: event.clientY };
        pending = null;
        // A busy page may be told of the second click before what the first chose is read.
        clearTimeout(readingTimer);
        if (card && !event.composedPath().includes(card.floating.host)) closeCard(false);
      },
      { capture: true },
    );

    ctx.addEventListener(
      window,
      "keydown",
      (event) => {
        if (!event.isTrusted) return;
        if (event.key === "Escape") pending = null;
        const onButton = button !== null && hasFocus(button.floating);
        if (event.key === "Escape" && (onButton || card)) {
          // The page's own Escape, such as closing its dialog, waits for the next one.
          event.preventDefault();
          event.stopImmediatePropagation();
          hideButton();
          if (card) closeCard(true);
          else giveFocusBack();
          // Letting go of this key offers no button for what was chosen under the card.
          changed = false;
        } else if (event.key === "Escape") {
          hideButton();
        } else if (event.key === "Tab" && button && !onButton && !event.shiftKey) {
          // The button comes right after its text, though it is at the end of the page.
          enter(event, button.element, button.place);
        } else if (event.key === "Tab" && card && !hasFocus(card.floating) && !event.shiftKey) {
          enter(event, card.frame, card.place);
        } else if (event.key === "Tab" && onButton) {
          // On from where the Learner was, by the browser's own Tab.
          hideButton();
          giveFocusBack();
        }
      },
      { capture: true },
    );

    ctx.onInvalidated(() => {
      pending = null;
      hideButton();
      closeCard(false);
    });

    // Flumii has the Dictionary itself.
    if (window.origin === __FLUMII_ORIGIN__) return;

    const showsHere = buttonShowsOn(siteHost());
    ctx.onInvalidated(
      showsHere.watch((shows) => {
        pending = null;
        hideButton();
        // Back at once for what is still chosen.
        const selected = shows && !card ? readSelection(document) : null;
        if (selected) void respond(selected, false);
      }),
    );

    ctx.addEventListener(document, "selectionchange", () => {
      changed = true;
      pending = null;
      hideButton();
    });

    /**
     * Shows the button for `selected`, or the card at once when it was
     * double-clicked, as far as the Learner has these turned on.
     */
    async function respond(selected: Selected, doubleClicked: boolean) {
      const mine = (pending = Symbol());
      // Read each time: a page kept for the Back button is not told of a change.
      const [shows, looksUp] = await Promise.all([
        showsHere.getValue(),
        doubleClicked && doubleClickLooksUp.getValue(),
      ]).catch(() => [false, false]);
      if (pending !== mine || !shows) return;
      if (!looksUp) return showButton(selected);
      ctx.setTimeout(() => {
        if (pending === mine) showCard(selected, { focus: false });
      }, THIRD_CLICK);
    }

    /** Offers the button once the Learner has let go of the mouse or the key. */
    function offer(event: Event) {
      const [target] = event.composedPath();
      if (!event.isTrusted) return;
      // A press on the text chosen clears it only after this event.
      readingTimer = ctx.setTimeout(() => {
        if (!changed || card) return;
        changed = false;
        const selected = readSelection(target);
        if (!selected) return;
        const { text, place } = selected;
        const doubleClicked =
          event instanceof MouseEvent && isWordDoubleClicked(event, pressedAt, text, place.boxes().text);
        void respond(selected, doubleClicked);
      }, 0);
    }
    ctx.addEventListener(window, "mouseup", offer, { capture: true });
    ctx.addEventListener(window, "keyup", offer, { capture: true });
  },
});
