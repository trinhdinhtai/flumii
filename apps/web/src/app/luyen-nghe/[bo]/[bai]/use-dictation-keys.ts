import { useEffect, useEffectEvent } from "react";
import { inside, isComposing } from "@/components/lesson";

/** What opens over the lesson and keeps its keys: a menu may stand outside the dialog it opened from. */
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu]";
/** What Enter already means something to, the box included. */
const TAKES_ENTER = `${OVERLAY}, a, button, input, textarea, [role=switch], [role=listbox]`;

/**
 * Whether Ctrl is pressed with `bracket`: the key that writes it, or the one
 * in its place where a keyboard has a letter there, as the Vietnamese one has
 * ư and ơ. Any other key there may be one the browser zooms with.
 */
function isBracket(event: KeyboardEvent, bracket: "[" | "]"): boolean {
  if (event.key === bracket) return true;
  return event.code === (bracket === "[" ? "BracketLeft" : "BracketRight") && /^\p{L}$/u.test(event.key);
}

/**
 * The keys that work from anywhere on the page: Ctrl pressed and released by
 * itself to listen, Ctrl+[ and Ctrl+] for the line before and the one after,
 * and Enter wherever it means nothing else. Ctrl along with anything else,
 * such as to copy, paste or zoom, is left to the browser.
 */
export function useDictationKeys({
  enabled,
  onEnter,
  onListen,
  onPrevious,
  onNext,
}: {
  enabled: boolean;
  onEnter: () => void;
  onListen: () => void;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const enter = useEffectEvent(onEnter);
  const listen = useEffectEvent(onListen);
  const previous = useEffectEvent(onPrevious);
  const next = useEffectEvent(onNext);

  useEffect(() => {
    if (!enabled) return;
    /** Whether Ctrl is down and nothing else has been pressed with it. */
    let ctrlAlone = false;
    const notAlone = () => {
      ctrlAlone = false;
    };

    function onKeyDown(event: KeyboardEvent) {
      const isCtrl = event.key === "Control";
      const onlyCtrl = (isCtrl || event.ctrlKey) && !event.shiftKey && !event.altKey && !event.metaKey;
      if (event.key === "Enter" && !event.ctrlKey && !event.repeat && !isComposing(event)) {
        if (inside(event, TAKES_ENTER)) return;
        // The box takes the focus from here, and would take this line break too.
        event.preventDefault();
        enter();
        return;
      }
      if (!onlyCtrl || isComposing(event) || inside(event, OVERLAY)) return notAlone();
      if (isCtrl) {
        // Held down, it repeats: whether it is alone was settled by the first.
        if (!event.repeat) ctrlAlone = true;
        return;
      }
      notAlone();
      const back = isBracket(event, "[");
      if (!back && !isBracket(event, "]")) return;
      // Firefox goes back and forward a page with these.
      event.preventDefault();
      if (event.repeat) return;
      if (back) previous();
      else next();
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.key !== "Control") return;
      if (ctrlAlone && !isComposing(event)) listen();
      notAlone();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    // Ctrl with the mouse, or released in another window.
    const others = ["pointerdown", "wheel", "blur"];
    others.forEach((name) => window.addEventListener(name, notAlone, { passive: true }));
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      others.forEach((name) => window.removeEventListener(name, notAlone));
    };
  }, [enabled]);
}
