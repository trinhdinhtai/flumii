"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** A part of the lesson; a step has its number, the Định nghĩa none. */
export type ContentsItem = { id: string; title: string; number?: number };

/**
 * The parts of a Grammar Lesson, beside it on wide screens, with the part
 * being read marked: the last one whose top has passed a quarter of the
 * way down the screen, or the last of all once the page is scrolled to its end.
 */
export function LessonContents({ items }: { items: ContentsItem[] }) {
  const [current, setCurrent] = useState(items[0]?.id);

  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const parts = items.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    const scroller = scrollParent(navRef.current);
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4 && scroller.scrollTop > 0;
        const line = innerHeight * 0.25;
        const passed = parts.filter((part) => part.getBoundingClientRect().top <= line);
        setCurrent((atEnd ? parts.at(-1) : passed.at(-1))?.id ?? items[0]?.id);
      });
    };
    update();
    // The page scrolls in the frame's panel on wide screens, the window on phones.
    const target = scroller === document.scrollingElement ? window : scroller;
    target.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", update);
    };
  }, [items]);

  return (
    <nav ref={navRef} aria-label="Trong bài này" className="flex flex-col gap-3">
      <p className="text-xs font-medium text-muted-foreground">Trong bài này</p>
      <ol className="flex flex-col border-l">
        {items.map(({ id, title, number }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              className={cn(
                "-ml-px flex gap-2.5 border-l py-1.5 pl-3 text-sm text-pretty text-muted-foreground outline-none transition-colors duration-200 ease-out hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                current === id ? "border-primary font-medium text-foreground" : "border-transparent",
              )}
            >
              <span aria-hidden className="w-3 shrink-0 tabular-nums">
                {number}
              </span>
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The nearest box around `el` that scrolls, or the page itself. */
function scrollParent(el: HTMLElement | null): Element {
  for (let at = el?.parentElement; at; at = at.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.scrollingElement ?? document.documentElement;
}
