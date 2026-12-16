import type { ComponentProps } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

/**
 * A list that scrolls in its own box, such as in a dialog or popover: the
 * shadcn scroll bar, and ends that fade while more is hidden past them. It is
 * as tall as what it holds, up to the height `className` or its flex parent
 * allows.
 */
export function FadeScrollArea({ className, ...props }: ComponentProps<typeof ScrollArea>) {
  return (
    <ScrollArea
      className={cn(
        "flex min-h-0 flex-col *:data-[slot=scroll-area-viewport]:scroll-fade *:data-[slot=scroll-area-viewport]:overscroll-contain",
        // Its height as a flex item: a percentage, as shadcn sets, has nothing
        // to go by where only the most it may be is known.
        "*:data-[slot=scroll-area-viewport]:h-auto *:data-[slot=scroll-area-viewport]:min-h-0 *:data-[slot=scroll-area-viewport]:flex-auto",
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
