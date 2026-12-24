"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { watchScroll } from "@/lib/watch-scroll";

/** How far down a page is before the way back up shows, in pixels. */
const SHOW_AFTER = 400;

/**
 * A round button in the corner of a long page that goes back to its top,
 * above the tab bar on phones. It shows once the page is scrolled down, and
 * the ring around it fills as the page is read.
 */
export function ScrollToTop() {
  const anchor = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const scroller = useRef<Element>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!anchor.current) return;
    return watchScroll(anchor.current, (box) => {
      scroller.current = box;
      const room = box.scrollHeight - box.clientHeight;
      const read = room > 0 ? Math.min(1, Math.max(0, box.scrollTop / room)) : 0;
      // Set by hand, so that scrolling does not render.
      if (ring.current) ring.current.style.strokeDashoffset = String(1 - read);
      setShown(box.scrollTop > SHOW_AFTER);
    });
  }, []);

  function goToTop() {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.current?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  }

  return (
    <div
      ref={anchor}
      className={cn(
        "fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 transition-[opacity,translate,visibility] duration-200 ease-out motion-reduce:transition-none md:right-8 md:bottom-8",
        !shown && "invisible translate-y-2 opacity-0",
      )}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label="Lên đầu trang"
              onClick={goToTop}
              className="relative size-11 rounded-full bg-card hover:bg-muted dark:hover:bg-muted"
            />
          }
        >
          <svg aria-hidden viewBox="0 0 44 44" fill="none" strokeWidth={2} className="absolute inset-0 size-full -rotate-90">
            <circle cx={22} cy={22} r={21} className="stroke-foreground/15" />
            <circle
              ref={ring}
              cx={22}
              cy={22}
              r={21}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1}
              className="stroke-primary"
            />
          </svg>
          <ArrowUp aria-hidden />
        </TooltipTrigger>
        <TooltipContent side="left">Lên đầu trang</TooltipContent>
      </Tooltip>
    </div>
  );
}
