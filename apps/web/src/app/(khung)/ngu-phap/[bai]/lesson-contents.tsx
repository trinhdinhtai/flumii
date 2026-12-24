"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { watchScroll } from "@/lib/watch-scroll";

/** A part of the lesson; `nested` when it is a form inside the part above, such as Phủ định in Cấu trúc. */
export type ContentsItem = { id: string; title: string; nested?: boolean };

/** How far down the screen a part's top must have come for it to be the one being read, just under where a link to it lands. */
const READING_LINE = 120;

/** Where the line turns to reach a part at another depth, in pixels: the room `pt-3` leaves above it. */
const TURN = 12;

/** The contents' line as drawn: its path, its height, and which stretch of it each part has. */
type Line = { path: string; height: number; stretches: Record<string, { top: number; height: number }> };

/**
 * The parts of a Grammar Lesson, beside it on wide screens, along a line
 * that steps in around nested ones. The part being read is marked: the last
 * one whose top has passed the reading line, or the last of all once the
 * page is scrolled to its end. The mark slides along the line, through its
 * turns, from one part to the next.
 */
export function LessonContents({ items }: { items: ContentsItem[] }) {
  const [current, setCurrent] = useState(items[0]?.id);

  useEffect(() => {
    const parts = items.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (parts.length === 0) return;
    return watchScroll(parts[0], (scroller) => {
      const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4 && scroller.scrollTop > 0;
      const passed = parts.filter((part) => part.getBoundingClientRect().top <= READING_LINE);
      setCurrent(((atEnd ? parts : passed).at(-1) ?? parts[0]).id);
    });
  }, [items]);

  const list = useRef<HTMLOListElement>(null);
  const [line, setLine] = useState<Line | null>(null);

  // Titles wrap as fonts load and the column changes width, so the line is measured, not worked out.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setLine(measure(el, items)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [items]);

  const stretch = line?.stretches[current];

  return (
    <nav aria-label="Trong bài này" className="flex flex-col gap-3">
      <p className="text-sm font-semibold">Trong bài này</p>
      <ol ref={list} className="relative flex flex-col">
        {items.map(({ id, title, nested = false }, i) => {
          const turns = i > 0 && (items[i - 1].nested ?? false) !== nested;
          return (
            <li key={id} className={cn("relative", turns && "pt-3")}>
              {turns && (
                <svg aria-hidden viewBox="0 0 13 12" fill="none" className="absolute top-0 left-0 h-3 w-[13px] stroke-foreground/15">
                  <path d={nested ? "M.5 0 12.5 12" : "M12.5 0 .5 12"} />
                </svg>
              )}
              <span
                aria-hidden
                className={cn(
                  "absolute bottom-0 w-px bg-foreground/15",
                  turns ? "top-3" : "top-0",
                  nested ? "left-3" : "left-0",
                )}
              />
              <a
                href={`#${id}`}
                aria-current={current === id ? "location" : undefined}
                className={cn(
                  "block rounded-sm py-1.5 text-sm text-pretty text-muted-foreground outline-none transition-colors duration-200 ease-out hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  nested ? "pl-7" : "pl-4",
                  current === id && "font-medium text-foreground",
                )}
              >
                {title}
              </a>
            </li>
          );
        })}
        {line && stretch && (
          // Cut to the shape of the line, so what slides behind it shows only on the line.
          <li
            role="presentation"
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 w-3.5"
            style={{ height: line.height, maskImage: lineMask(line) }}
          >
            <span
              className="absolute inset-x-0 top-0 bg-primary transition-[translate,height] duration-300 ease-out motion-reduce:transition-none"
              style={{ translate: `0 ${stretch.top}px`, height: stretch.height }}
            />
          </li>
        )}
      </ol>
    </nav>
  );
}

/** The line beside the parts in `list`, whose first children are `items` in order. */
function measure(list: HTMLElement, items: ContentsItem[]): Line {
  const points: string[] = [];
  const stretches: Line["stretches"] = {};
  items.forEach(({ id, nested = false }, i) => {
    const row = list.children[i] as HTMLElement;
    const turns = i > 0 && (items[i - 1].nested ?? false) !== nested;
    const top = row.offsetTop + (turns ? TURN : 0);
    const bottom = row.offsetTop + row.offsetHeight;
    const x = nested ? 13 : 1;
    points.push(`${x} ${top}`, `${x} ${bottom}`);
    stretches[id] = { top, height: bottom - top };
  });
  return { path: `M${points.join("L")}`, height: list.offsetHeight, stretches };
}

/** `line` as a mask image: a stroke two pixels wide. */
function lineMask({ path, height }: Line) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="${height}"><path d="${path}" fill="none" stroke="black" stroke-width="2"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
