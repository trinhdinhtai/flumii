"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** A level of the path: `count` lessons, of which `done` are completed or known; null for a Visitor, who has no progress. */
export type LevelNavItem = { id: string; level: string; name: string; count: number; done: number | null };

/**
 * The path's levels, each with how many of its lessons are completed or known and
 * opening its part of the path: a column beside the lessons on wide screens,
 * a row above them, scrolled sideways, on narrower ones. The level whose
 * lessons are in view is the current one, marked as the sidebar marks the
 * current page.
 */
export function LevelNav({ items }: { items: LevelNavItem[] }) {
  const [current, setCurrent] = useState(items[0]?.id);

  useEffect(() => {
    const sections = items.map(({ id }) => document.getElementById(id)).filter((el) => el !== null);
    let frame = 0;
    // The current level is the last whose part starts above a line a third of
    // the way down the screen, or the last level once the page can scroll no more.
    const update = () => {
      frame = 0;
      const scroller = sections[0]?.closest<HTMLElement>("[data-frame-scroll]");
      const end =
        scroller && scroller.scrollHeight > scroller.clientHeight
        ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
        : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const line = window.innerHeight / 3;
      const passed = sections.filter((section) => section.getBoundingClientRect().top <= line);
      const at = end ? sections.at(-1) : (passed.at(-1) ?? sections[0]);
      if (at) setCurrent(at.id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // Capturing, so the frame's own scroller is heard as well as the window.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  return (
    <nav aria-label="Trình độ">
      <ol className="relative -mx-1 flex gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:p-0">
        {items.map(({ id, level, name, count, done }) => {
          const active = id === current;
          return (
            <li key={id} className="shrink-0 lg:shrink">
              <a
                href={`#${id}`}
                aria-current={active ? "location" : undefined}
                onClick={() => setCurrent(id)}
                className={cn(
                  "flex h-12 min-w-40 flex-col justify-center gap-1.5 rounded-xl px-3 lg:min-w-0 text-sm outline-none transition-colors duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-card",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="w-6 shrink-0 font-semibold tracking-tight">{level}</span>
                  <span className={cn("min-w-0 flex-1 whitespace-nowrap lg:truncate", active ? "font-medium" : "text-muted-foreground")}>
                    {name}
                  </span>
                  <span className={cn("shrink-0 text-xs tabular-nums", !active && "text-muted-foreground")}>
                    {done !== null && (
                      <>
                        <span className="sr-only">Đã xong </span>
                        {done}/
                      </>
                    )}
                    {count} bài
                  </span>
                </span>
                {done !== null && <LevelProgress done={done} count={count} />}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** How many of a level's `count` lessons are `done`, as a bar; read out by the "x/y bài" beside it. */
function LevelProgress({ done, count }: { done: number; count: number }) {
  return (
    <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-foreground/10">
      <span
        className="block h-full rounded-full bg-foreground/60"
        style={{ width: `${count > 0 ? (done / count) * 100 : 0}%` }}
      />
    </span>
  );
}
