"use client";

import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/** How far a drag goes, in pixels, before letting go of it moves on. */
const DISTANCE = 70;
/** How much of a drag shows when there is nowhere to go that way. */
const RESISTANCE = 0.25;
/** How long the element takes to spring back, in milliseconds. */
const SETTLE_MS = 200;

/**
 * Swiping an element sideways, by finger, mouse or a touchpad's two
 * fingers: it follows the drag and, let go far enough, calls `onLeft` or
 * `onRight`; otherwise it springs back. A direction without its callback
 * only gives a little. Spread the returned handlers and ref on the
 * element; its CSS should leave vertical scrolling to the page
 * (`touch-pan-y`).
 */
export function useSwipe<T extends HTMLElement>({
  onLeft,
  onRight,
}: {
  onLeft?: () => void;
  onRight?: () => void;
}) {
  const element = useRef<T | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; sideways: boolean | null } | null>(null);
  /** Whether the press just let go was a drag, so its click is not a tap. */
  const wasDrag = useRef(false);
  const actions = useRef({ onLeft, onRight });
  useEffect(() => {
    actions.current = { onLeft, onRight };
  });

  /** When the page may scroll sideways again, once the element is back in place. */
  const unclip = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    clearTimeout(unclip.current);
    document.documentElement.style.overflowX = "";
  }, []);

  function show(dx: number, settle: boolean) {
    const el = element.current;
    if (!el) return;
    const { onLeft, onRight } = actions.current;
    const shown = (dx < 0 ? onLeft : onRight) ? dx : dx * RESISTANCE;
    el.style.transition = settle ? `transform ${SETTLE_MS}ms ease-out` : "none";
    el.style.transform = shown === 0 ? "" : `translateX(${shown}px) rotate(${shown / 60}deg)`;
    // Dragged past the window's edge, the element would give the page a
    // sideways scrollbar for a moment; the page clips it until it is back.
    const root = document.documentElement.style;
    clearTimeout(unclip.current);
    if (shown !== 0) root.overflowX = "clip";
    else unclip.current = setTimeout(() => (root.overflowX = ""), settle ? SETTLE_MS : 0);
  }

  /** Calls the callback for a drag of `dx`, if it went far enough. */
  function finish(dx: number) {
    const { onLeft, onRight } = actions.current;
    show(0, true);
    if (dx <= -DISTANCE) onLeft?.();
    else if (dx >= DISTANCE) onRight?.();
  }

  /**
   * Takes the element: a touchpad swipe arrives on it as sideways wheel
   * events, and ends when they stop.
   */
  function ref(el: T | null) {
    element.current = el;
    if (!el) return;
    let dx = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      dx -= e.deltaX;
      show(dx, false);
      clearTimeout(timer);
      timer = setTimeout(() => {
        finish(dx);
        dx = 0;
      }, 120);
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(timer);
    };
  }

  return {
    ref,
    onPointerDown(e: PointerEvent<T>) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // A mouse press on a control is a click, not a drag.
      if (e.pointerType === "mouse" && (e.target as HTMLElement).closest("button, a, [role=menuitem]")) return;
      wasDrag.current = false;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, sideways: null };
    },
    onPointerMove(e: PointerEvent<T>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      // The first few pixels say whether this is a swipe or a scroll.
      if (d.sideways === null && Math.hypot(dx, dy) > 8) {
        d.sideways = Math.abs(dx) > Math.abs(dy);
        if (d.sideways) {
          // Captured, the drag goes on outside the element; a pointer let go already cannot be.
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          // A mouse drag would select the text it passes over.
          window.getSelection()?.removeAllRanges();
        }
      }
      if (!d.sideways) return;
      e.preventDefault();
      d.dx = dx;
      show(dx, false);
    },
    onPointerUp(e: PointerEvent<T>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      wasDrag.current = d.sideways === true;
      if (d.sideways) finish(d.dx);
    },
    onPointerCancel() {
      drag.current = null;
      show(0, true);
    },
    /** After a drag, the click its release makes is not a tap. */
    onClickCapture(e: MouseEvent<T>) {
      if (wasDrag.current) {
        e.stopPropagation();
        e.preventDefault();
        wasDrag.current = false;
      }
    },
  };
}
