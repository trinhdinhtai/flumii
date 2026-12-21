"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";

/** How long a page that is still loading may take to grow back to where it was. */
const RESTORE_MS = 3000;

/** The Navigation API as far as it is used here; TypeScript does not know it yet. */
type WithNavigation = { navigation?: { currentEntry: { key: string } | null } };

/**
 * Names the page shown at this step of the browser's history: Back returns to
 * the same step, a link makes a new one. Null in a browser without the
 * Navigation API, where Back starts at the top.
 */
function historyStep() {
  const key = (window as WithNavigation).navigation?.currentEntry?.key;
  return key ? `${key} ${window.location.pathname}` : null;
}

/**
 * The page inside the frame, with its bar. From `md` up it scrolls by
 * itself; on phones the whole document scrolls, so the browser can tuck
 * its own bars away. That is why it keeps the browser's scroll bar, drawn
 * as the shadcn one (`scrollbar-desk` in globals.css), where lists use
 * FadeScrollArea.
 */
export function FrameScroll({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={scroller}
      data-frame-scroll
      className="flex w-full flex-1 flex-col md:min-h-0 md:scrollbar-desk md:overflow-y-auto"
    >
      <Suspense>
        <ScrollPosition scroller={scroller} />
      </Suspense>
      {children}
    </div>
  );
}

/**
 * Does for the scroller what a browser only does for the document: a new page
 * starts at its top, and Back or Forward returns to where the page was left.
 */
function ScrollPosition({ scroller }: { scroller: RefObject<HTMLDivElement | null> }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  /** Where each step of the history was left. */
  const left = useRef(new Map<string, number>());
  const shown = useRef(pathname);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const onScroll = () => {
      const step = historyStep();
      if (step) left.current.set(step, element.scrollTop);
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [scroller]);

  useLayoutEffect(() => {
    const element = scroller.current;
    const before = shown.current;
    if (!element) return;
    shown.current = pathname;
    const step = historyStep();
    const target = step ? left.current.get(step) : undefined;
    if (target === undefined) {
      // A change of the query alone, such as a search, stays where it is.
      if (before !== pathname) element.scrollTo({ top: 0 });
      return;
    }

    element.scrollTo({ top: target });
    if (element.scrollTop >= target - 1) return;
    // The page is still loading and too short: follow it as it grows, until
    // the Learner scrolls themselves.
    const growth = new MutationObserver(() => {
      element.scrollTo({ top: target });
      if (element.scrollTop >= target - 1) stop();
    });
    const timer = setTimeout(stop, RESTORE_MS);
    function stop() {
      growth.disconnect();
      clearTimeout(timer);
      element?.removeEventListener("wheel", stop);
      element?.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    }
    growth.observe(element, { childList: true, subtree: true, attributes: true });
    element.addEventListener("wheel", stop, { passive: true });
    element.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return stop;
  }, [scroller, pathname, query]);

  return null;
}
