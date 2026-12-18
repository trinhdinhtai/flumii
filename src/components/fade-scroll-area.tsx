"use client";

import { type ComponentProps, useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

/**
 * A list that scrolls in its own box, such as in a dialog or popover: the
 * shadcn scroll bar, and ends that fade while more is hidden past them. It is
 * as tall as what it holds, up to the height `className` or its flex parent
 * allows. `horizontal` scrolls a row sideways instead, such as tabs on a
 * phone, its left and right ends fading and no scroll bar shown; a mouse
 * wheel turns it too, as a finger swipes it.
 */
export function FadeScrollArea({
  className,
  orientation = "vertical",
  ...props
}: ComponentProps<typeof ScrollArea> & { orientation?: "vertical" | "horizontal" }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = root.current?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (orientation !== "horizontal" || !viewport) return;
    // A wheel scrolls down and up; the row turns with it while it can go
    // that way, and past its end the page scrolls as before.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const end = viewport.scrollWidth - viewport.clientWidth;
      const canTurn = event.deltaY > 0 ? viewport.scrollLeft < end - 1 : viewport.scrollLeft > 0;
      if (!canTurn) return;
      event.preventDefault();
      viewport.scrollLeft += event.deltaY;
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [orientation]);

  return (
    <ScrollArea
      ref={root}
      className={cn(
        orientation === "horizontal"
          ? // `relative`: what is absolute inside, such as sr-only text, scrolls
            // with the row instead of widening the page.
            // No scroll bar: the fading ends say there is more.
            "*:data-[slot=scroll-area-scrollbar]:hidden *:data-[slot=scroll-area-viewport]:relative *:data-[slot=scroll-area-viewport]:scroll-fade-x *:data-[slot=scroll-area-viewport]:overscroll-x-contain"
          : [
              "flex min-h-0 flex-col *:data-[slot=scroll-area-viewport]:scroll-fade *:data-[slot=scroll-area-viewport]:overscroll-contain",
              // Its height as a flex item: a percentage, as shadcn sets, has nothing
              // to go by where only the most it may be is known.
              "*:data-[slot=scroll-area-viewport]:h-auto *:data-[slot=scroll-area-viewport]:min-h-0 *:data-[slot=scroll-area-viewport]:flex-auto",
            ],
        className,
      )}
      {...props}
    />
  );
}

/** The part of a FadeScrollArea around `element` that scrolls. */
export function viewportOf(element: HTMLElement | null) {
  return element?.closest("[data-slot=scroll-area-viewport]") ?? null;
}
