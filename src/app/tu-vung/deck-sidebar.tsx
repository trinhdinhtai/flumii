"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { DECK_SIDEBAR_COOKIE } from "@/app/tu-vung/deck-sidebar-cookie";

/** A Curated Deck of the level, as the sidebar lists it. */
export type SidebarDeck = {
  /** Its Topic's key, the [chu-de] of its path. */
  topic: string;
  name: string;
  /** How many of its Words are the Learner's Cards, of `total`. */
  learned: number;
  total: number;
  /** Whether every Word of it is learned. */
  done: boolean;
  /** Where picking it goes: its Learn Session, or Luyện lại once learned. Keeps ?mode. */
  href: string;
};

const WIDE = "(min-width: 80rem)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the screen has room for the sidebar beside the session (xl). */
function useWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/**
 * A panel and a chevron, after lucide's PanelLeftOpen and PanelLeftClose: the
 * chevron points the way the panel will move and turns about as it opens or
 * closes, the frame staying put, so the two states read as one icon. `side`
 * is the edge the panel comes from: the left for the sidebar, the bottom for
 * the sheet, where the whole icon is turned.
 */
function ToggleIcon({ open, side }: { open: boolean; side: "left" | "bottom" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("size-4", side === "bottom" && "-rotate-90")}
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
      <path
        d="m13.5 9 3 3-3 3"
        className={cn(
          "origin-center transition-[rotate] duration-300 ease-[cubic-bezier(0.2,0,0,1)] [transform-box:fill-box] motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </svg>
  );
}

/**
 * The level's Decks as the page last loaded them. The sidebar lives in the
 * level's layout, which Next does not load again as the Learner switches
 * Decks; the page does, so its sheet hands on the fresh counts to the
 * sidebar here. Keyed by level, so a sidebar never shows another level's.
 */
let fresh: { level: string; decks: SidebarDeck[] } | null = null;
const freshListeners = new Set<() => void>();

function subscribeFresh(onChange: () => void) {
  freshListeners.add(onChange);
  return () => freshListeners.delete(onChange);
}

function useFreshDecks(level: string, decks: SidebarDeck[]) {
  const latest = useSyncExternalStore(subscribeFresh, () => fresh, () => null);
  return latest?.level === level ? latest.decks : decks;
}

/** The Topic key of the Deck being learned, from the path's [chu-de]. */
function useCurrentTopic() {
  return useParams<{ "chu-de": string }>()["chu-de"];
}

/**
 * The other Curated Decks of the level, on a screen too narrow for the
 * sidebar: the header's button, and a sheet that rises from the bottom.
 */
export function DeckSheet({
  level,
  levelName,
  decks,
}: {
  /** The level's path, which tells one level's Decks from another's. */
  level: string;
  /** The level the Decks are of, such as "B1" or "550–784". */
  levelName: string;
  decks: SidebarDeck[];
}) {
  const wide = useWide();
  useEffect(() => {
    fresh = { level, decks };
    freshListeners.forEach((onChange) => onChange());
  }, [level, decks]);
  const current = useCurrentTopic();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Danh sách bộ từ"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "shrink-0 xl:hidden" })}
      >
        <ToggleIcon open={open} side="bottom" />
      </button>
      {/* Left open as the screen widens, the sheet gives way to the sidebar. */}
      <Drawer open={open && !wide} onOpenChange={setOpen} showSwipeHandle>
        <DrawerContent>
          {/* Flush left with the ruler below, not centred. */}
          <DrawerHeader className="mx-auto w-full max-w-lg px-6 group-data-[swipe-axis=y]/drawer-popup:text-left">
            <DrawerTitle>Bộ từ</DrawerTitle>
            <DrawerDescription>Trình độ {levelName}</DrawerDescription>
            <LevelSummary decks={decks} className="mt-3" />
          </DrawerHeader>
          <div
            ref={scrollToCurrent}
            className="relative min-h-0 grow scroll-fade overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <DeckRuler
              decks={decks}
              current={current}
              touch
              onPick={() => setOpen(false)}
              className="mx-auto max-w-lg px-6 py-6"
            />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

/**
 * The other Curated Decks of the level, in the margin of a wide screen beside
 * a Learn Session: a sidebar that slides away to a thin edge and back, after
 * chanhdai.com's, and remembers whether it is shown. It lives in the level's
 * layout, so it stays put while the Learner switches between its Decks.
 */
export function DeckSidebar({
  level,
  levelName,
  decks: loaded,
  defaultOpen,
}: {
  /** The level's path, which tells one level's Decks from another's. */
  level: string;
  /** The level the Decks are of, such as "B1" or "550–784". */
  levelName: string;
  decks: SidebarDeck[];
  /** Whether it is shown, as the Learner last left it. */
  defaultOpen: boolean;
}) {
  const decks = useFreshDecks(level, loaded);
  const current = useCurrentTopic();
  const [open, setOpen] = useState(defaultOpen);
  const label = open ? "Ẩn danh sách bộ từ" : "Hiện danh sách bộ từ";

  function toggle() {
    const next = !open;
    setOpen(next);
    const value = next ? "mo" : "dong";
    document.cookie = `${DECK_SIDEBAR_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    // For the skeleton, should the level's layout load afresh this visit.
    document.documentElement.setAttribute(`data-${DECK_SIDEBAR_COOKIE}`, value);
  }

  return (
    // 20rem, for the names beside their counts. Fixed, so the session stays centred: on the
    // narrower screens it shows on, it laps over the session's edge, as a panel above it may.
    <div className="fixed top-3 left-4 isolate z-40 flex flex-col [--sidebar-radius:var(--radius-xl)] [--sidebar-width:--spacing(80)] max-xl:hidden">
      <nav
        id="deck-sidebar"
        aria-label={`Bộ từ trình độ ${levelName}`}
        className={cn(
          "relative flex h-[calc(100svh-(--spacing(6)))] w-(--sidebar-width) flex-col rounded-(--sidebar-radius) border bg-background",
          "transition-[translate] duration-350 ease-[cubic-bezier(0.24,0.88,0.28,0.92)] motion-reduce:transition-none",
          // A 1px edge stays to show where it went.
          !open && "-translate-x-[calc(var(--sidebar-width)-1px)]",
        )}
      >
        <div
          inert={!open}
          className={cn(
            "flex min-h-0 grow flex-col",
            // Put away, the panel still shows a strip at the screen's edge: its content fades out
            // so nothing peeks through it, and back in as the panel returns.
            "transition-opacity duration-200 ease-out motion-reduce:transition-none",
            open ? "opacity-100 delay-100" : "opacity-0",
          )}
        >
          <div className="flex shrink-0 flex-col gap-3 border-b px-4 pt-4 pb-3">
            <p className="text-sm font-medium">Trình độ {levelName}</p>
            <LevelSummary decks={decks} />
          </div>
          <div
            className="grow scroll-fade overflow-x-clip overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <DeckRuler decks={decks} current={current} className="py-5.25 pr-3 pl-3" />
          </div>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={label}
                aria-expanded={open}
                aria-controls="deck-sidebar"
                onClick={toggle}
                className={cn(
                  // Straddles the right edge halfway down, so it rides along as the sidebar slides
                  // and is left by itself at the screen's edge once it is put away.
                  "absolute top-1/2 left-full z-10 grid size-7 -translate-1/2 place-items-center rounded-lg bg-background text-foreground inset-ring-1 inset-ring-border outline-none transition-all duration-150 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
                )}
              />
            }
          >
            <ToggleIcon open={open} side="left" />
          </TooltipTrigger>
          <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
      </nav>
    </div>
  );
}

/** Scrolls a list to the Deck being learned, which may be far down the level. */
function scrollToCurrent(scroller: HTMLElement | null) {
  const here = scroller?.querySelector<HTMLElement>("[aria-current=page]");
  if (scroller && here) scroller.scrollTop = here.offsetTop - scroller.clientHeight / 2;
}

/**
 * The Decks as a ruler: a line each, longer for the one being learned, with
 * two ticks between. `touch` spaces the rows out for a finger.
 */
function DeckRuler({
  decks,
  current,
  touch = false,
  onPick,
  className,
}: {
  decks: SidebarDeck[];
  /** The Topic key of the Deck being learned. */
  current: string;
  touch?: boolean;
  onPick?: () => void;
  className?: string;
}) {
  // Switching keeps the mode the Learner chose.
  const query = useSearchParams().get("mode") === "nhanh" ? "?mode=nhanh" : "";
  return (
    <div className={cn("flex flex-col", touch ? "gap-4" : "gap-2", className)}>
      {decks.map((deck, i) => {
        const here = deck.topic === current;
        return (
          <div key={deck.topic} className="contents">
            <Link
              href={deck.href + query}
              aria-current={here ? "page" : undefined}
              onClick={onPick}
              className={cn(
                "group relative flex h-px items-center gap-3 outline-none after:absolute after:top-1/2 after:left-0 after:size-full after:-translate-y-1/2 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/50",
                touch ? "after:p-5" : "after:p-3.5",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "block h-px shrink-0 bg-foreground/20 transition-[background-color,width] duration-200 ease-out group-hover:bg-foreground group-aria-[current=page]:bg-foreground",
                  here ? "w-10" : "w-6",
                )}
              />
              <span
                className={cn(
                  "min-w-0 truncate whitespace-nowrap text-muted-foreground transition-[color] ease-out group-hover:text-foreground group-aria-[current=page]:font-medium group-aria-[current=page]:text-foreground",
                  touch ? "text-base" : "text-sm",
                )}
              >
                {deck.name}
              </span>
              {/* The Words learned, as a count and a ring; a tick once all are. */}
              <span aria-hidden className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
                {deck.done ? (
                  <CircleCheck className="size-3.5 text-primary" />
                ) : (
                  <>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {deck.learned}/{deck.total}
                    </span>
                    <DeckRing learned={deck.learned} total={deck.total} />
                  </>
                )}
              </span>
              <span className="sr-only">
                {deck.done ? ", đã học hết" : `, đã học ${deck.learned} trên ${deck.total} từ`}
              </span>
            </Link>
            {i < decks.length - 1 && (
              <>
                <span aria-hidden className="block h-px w-6 bg-foreground/20" />
                <span aria-hidden className="block h-px w-6 bg-foreground/20" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The whole level at a glance: Topics done and Words learned, over a bar of
 * the Words. Heads the sidebar and the sheet.
 */
function LevelSummary({ decks, className }: { decks: SidebarDeck[]; className?: string }) {
  const learned = decks.reduce((sum, d) => sum + d.learned, 0);
  const total = decks.reduce((sum, d) => sum + d.total, 0);
  const done = decks.filter((d) => d.done).length;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="flex h-4 items-center justify-between text-xs text-muted-foreground">
        <span>
          <span className="font-medium text-foreground tabular-nums">
            {done}/{decks.length}
          </span>{" "}
          chủ đề đã xong
        </span>
        <span className="tabular-nums">
          {learned}/{total} từ
        </span>
      </p>
      <Progress
        value={learned}
        max={Math.max(total, 1)}
        aria-label="Từ đã học của trình độ"
        getAriaValueText={() => `${learned}/${total} từ đã học`}
      />
    </div>
  );
}

const RING = 16;
const RING_STROKE = 2.5;
const RING_RADIUS = (RING - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** A Deck's Words learned as a small ring, for a row of the ruler. */
function DeckRing({ learned, total }: { learned: number; total: number }) {
  const share = total > 0 ? Math.min(learned / total, 1) : 0;
  return (
    <svg aria-hidden viewBox={`0 0 ${RING} ${RING}`} className="size-3.5 -rotate-90">
      <circle
        cx={RING / 2}
        cy={RING / 2}
        r={RING_RADIUS}
        fill="none"
        strokeWidth={RING_STROKE}
        className="stroke-foreground/15"
      />
      {share > 0 && (
        <circle
          cx={RING / 2}
          cy={RING / 2}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - share)}
          className="stroke-primary"
        />
      )}
    </svg>
  );
}
