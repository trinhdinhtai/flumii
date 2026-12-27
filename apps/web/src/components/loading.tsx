import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Placeholders shown while a page's content loads, shaped like what comes.
 * Screen readers hear "Đang tải…" once; globals.css keeps the shapes still
 * for people who ask for reduced motion.
 */
function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex w-full flex-col gap-6", className)}>
      <span className="sr-only">Đang tải…</span>
      <div aria-hidden className="contents">
        {children}
      </div>
    </div>
  );
}

/** A page heading and the line under it. */
function HeadingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-7 w-56 max-w-full" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

/**
 * A level's topics: columns follow the room beside the sidebar (an
 * `@container` above), and rows sit apart enough for the Đang học badge
 * on a card's top edge. Shared with the page, so loading lays out alike.
 */
export const TOPIC_GRID =
  "grid grid-cols-1 gap-x-3 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4";

/** Any page: a heading and a list. */
export function PageSkeleton() {
  return (
    <Loading>
      <HeadingSkeleton />
      <RowsSkeleton />
    </Loading>
  );
}

/** A list under a heading that is already there. */
export function ListSkeleton() {
  return (
    <Loading>
      <RowsSkeleton />
    </Loading>
  );
}

function RowsSkeleton() {
  return (
    <div className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}

/**
 * The two add-word buttons beside Sổ tay từ vựng's heading. Silent: the
 * Word Lists below say "Đang tải…" for the page.
 */
export function AddWordButtonsSkeleton() {
  return (
    <div aria-hidden className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
      <Skeleton className="h-9 w-36" />
      <Skeleton className="h-9 w-36" />
    </div>
  );
}

/**
 * Sổ tay từ vựng's Word Lists: their heading, then the lists as cards with
 * their icon, name, count and bar, two abreast from sm up.
 */
export function WordListsSkeleton() {
  return (
    <Loading className="gap-4">
      <Skeleton className="h-5 w-36" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2 pt-0.5">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** Ngữ pháp: its heading and action, the levels (a column on wide screens, a row on narrow ones), then a level's lessons as numbered steps. */
export function GrammarPathSkeleton() {
  return (
    <Loading className="gap-10">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-5 w-[28rem] max-w-full" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Skeleton className="h-11 w-44 rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg sm:max-w-md lg:w-80" />
        </div>
      </div>
      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 xl:gap-16">
        <div className="-mx-1 flex gap-1 overflow-hidden px-1 lg:mx-0 lg:flex-col lg:px-0 lg:pt-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-40 shrink-0 rounded-xl lg:w-full" />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center gap-4 py-2 md:gap-6">
            <Skeleton className="size-12 rounded-xl" />
            <Skeleton className="h-7 w-32" />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 md:gap-x-6">
              <Skeleton className="mx-auto mt-4 size-7 rounded-full" />
              <div className="flex flex-col gap-2 py-3.5">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** A ProgressHeader: the ring beside the title and figures. */
function ProgressHeaderSkeleton() {
  return (
    <div className="flex items-center gap-4">
      <Skeleton className="size-18 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-12 w-64 max-w-full" />
      </div>
    </div>
  );
}

/**
 * Courses, each with a card for each of its levels; with `header`, one
 * Course's levels under its page's ProgressHeader.
 */
export function BandsSkeleton({ header = false }: { header?: boolean }) {
  return (
    <Loading>
      {header && <ProgressHeaderSkeleton />}
      <div className="flex flex-col gap-4">
        {!header && <Skeleton className="h-7 w-32" />}
        <div className={TOPIC_GRID}>
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className="flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
            >
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-40 max-w-full" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** A level of a Course: its heading, progress and Topic cards. */
export function TopicsSkeleton() {
  return (
    <Loading>
      <ProgressHeaderSkeleton />
      <div className={TOPIC_GRID}>
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2 pt-0.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-12" />
              </div>
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** A Deck: its heading, progress and Words. */
export function WordsSkeleton() {
  return (
    <Loading>
      <HeadingSkeleton />
      <Skeleton className="h-2 w-full" />
      <div className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 px-5 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/**
 * A Learn Session as it opens: the way out beside the Deck's name, the
 * LESSON_SIZE slots for Words picked, the card of the Word over its covered
 * meaning, and Để sau, Biết rồi and Học.
 */
export function LearnSessionSkeleton({ deckSheet = false }: { deckSheet?: boolean }) {
  return (
    <Loading className="flex-1 gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="-ml-2 size-9 shrink-0 rounded-lg" />
          {/* Line for line as SessionHeader's name and mode (24px and 20px), so the row keeps its height. */}
          <div className="flex flex-col">
            <span className="flex h-6 items-center">
              <Skeleton className="h-4.5 w-44" />
            </span>
            <span className="flex h-5 items-center">
              <Skeleton className="h-3.5 w-24" />
            </span>
          </div>
          {/* The Deck list's button, on a screen too narrow for the sidebar. */}
          {deckSheet && <Skeleton className="ml-auto size-9 shrink-0 rounded-lg xl:hidden" />}
        </div>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-8 rounded-lg border border-dashed border-foreground/15" />
            ))}
          </div>
          {/* A line of small text, 20px like the real count. */}
          <div className="flex h-5 items-center justify-between">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        </div>
      </div>
      {/* Part for part as the session's card, so nothing in it moves once the Word arrives. */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
        <div className="relative flex flex-1 basis-0 flex-col items-center justify-center px-5 py-5 sm:px-8 sm:py-6">
          {/* The button to save the Word to a list. */}
          <Skeleton className="absolute top-2 right-2 size-8 rounded-lg" />
          <div className="flex flex-col items-center gap-3">
            {/* Part of speech, the Word (text-4xl, sm:text-5xl), then its two pronunciations. */}
            <Skeleton className="h-7 w-18 rounded-full" />
            <span className="flex h-10 items-center sm:h-12">
              <Skeleton className="h-8 w-40 sm:h-10 sm:w-44" />
            </span>
            <div className="grid grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-1">
              {Array.from({ length: 2 }, (_, i) => (
                <div key={i} className="contents">
                  <Skeleton className="h-6 w-17 rounded-full" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="size-9 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-1 basis-0 items-center justify-center border-t px-5 py-5 sm:px-8 sm:py-6">
          {/* The cover over the meaning, "Chạm để xem nghĩa", at its size. */}
          <Skeleton className="h-10 w-52.5 rounded-full" />
        </div>
      </div>
      {/* The same box as the session's sticky bar of choices, so the buttons do not move. */}
      <div className="-mx-4 -mb-6 px-4 pt-2 pb-4 sm:-mx-6 sm:px-6">
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      </div>
    </Loading>
  );
}

/**
 * A Dictation Lesson as it opens: its title and marks for its lines, the
 * play button and its settings over the line to write, then Câu trước, Kiểm
 * tra and Câu sau.
 */
export function DictationSkeleton() {
  return (
    <Loading className="flex-1 gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="-ml-2 size-9 shrink-0 rounded-lg" />
          {/* Line for line as SessionHeader's two lines (24px and 20px). */}
          <div className="flex flex-col">
            <span className="flex h-6 items-center">
              <Skeleton className="h-4.5 w-40" />
            </span>
            <span className="flex h-5 items-center">
              <Skeleton className="h-3.5 w-20" />
            </span>
          </div>
          <Skeleton className="ml-auto h-6 w-12 rounded-lg" />
          {/* Phím tắt, which a touch screen leaves out. */}
          <Skeleton className="-mr-2 size-9 shrink-0 rounded-lg pointer-coarse:hidden" />
        </div>
        <Skeleton className="h-1.5 rounded-full" />
      </div>
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
        <div className="flex flex-1 basis-0 flex-col items-center justify-center gap-3 py-6">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="h-4 w-24" />
          {/* Tốc độ and Tự phát lại. */}
          <Skeleton className="h-8 w-64 rounded-lg pointer-coarse:h-11" />
        </div>
        <div className="flex flex-1 basis-0 items-center justify-center border-t px-5 py-6 sm:px-8">
          <Skeleton className="h-8 w-full max-w-xl" />
        </div>
      </div>
      <div className="-mx-4 -mb-6 flex gap-2 px-4 pt-2 pb-4 sm:-mx-6 sm:px-6">
        <Skeleton className="size-12 rounded-lg" />
        <Skeleton className="h-12 flex-1 rounded-lg" />
        <Skeleton className="size-12 rounded-lg" />
      </div>
    </Loading>
  );
}

/** Widths for the skeleton's Deck names, varied like real Topics. */
const DECK_NAME_WIDTHS = ["w-32", "w-28", "w-24", "w-16", "w-30", "w-26", "w-14", "w-18", "w-28", "w-24", "w-30", "w-26"];

/**
 * The Deck sidebar of a Learn Session, as it will stand once loaded: the same
 * box, ruler and edge button, slid away if <html> says the Learner put it
 * away (data-bo-tu-thanh, set from the cookie before the first paint).
 */
export function DeckSidebarSkeleton() {
  return (
    <div className="fixed top-3 left-4 z-40 h-[calc(100svh-(--spacing(6)))] w-(--sidebar-width) rounded-xl border bg-background [--sidebar-width:--spacing(80)] max-xl:hidden in-data-[bo-tu-thanh=dong]:-translate-x-[calc(var(--sidebar-width)-1px)]">
      <div className="flex flex-col gap-3 border-b px-4 pt-4 pb-3 in-data-[bo-tu-thanh=dong]:opacity-0">
        {/* The level's name, then Topics done and Words learned over a bar. */}
        <span className="flex h-5 items-center">
          <Skeleton className="h-3.5 w-36" />
        </span>
        <div className="flex flex-col gap-2">
          <span className="flex h-4 items-center justify-between">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-14" />
          </span>
          <Skeleton className="h-1 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-2 py-5.25 pr-3 pl-3 in-data-[bo-tu-thanh=dong]:opacity-0">
        {DECK_NAME_WIDTHS.map((width, i) => (
          <div key={i} className="contents">
            <div className="flex h-px items-center gap-3">
              <span className="block h-px w-6 shrink-0 bg-foreground/20" />
              <Skeleton className={cn("h-3.5", width)} />
              {/* The Deck's count and ring. */}
              <Skeleton className="ml-auto h-3 w-8 shrink-0" />
              <Skeleton className="-ml-1.5 size-3.5 shrink-0 rounded-full" />
            </div>
            {i < DECK_NAME_WIDTHS.length - 1 && (
              <>
                <span className="block h-px w-6 bg-foreground/20" />
                <span className="block h-px w-6 bg-foreground/20" />
              </>
            )}
          </div>
        ))}
      </div>
      <div className="absolute top-1/2 left-full size-7 -translate-1/2 rounded-lg bg-background inset-ring-1 inset-ring-border" />
    </div>
  );
}
