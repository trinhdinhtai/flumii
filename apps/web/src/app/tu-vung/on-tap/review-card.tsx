"use client";

import { Fragment, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { Accent, Rating, ReviewItem } from "@flumii/core";
import { AccentContext, keycap, WordBack, WordFace } from "@/components/lesson";
import { formatInterval } from "@flumii/core/interval";
import { cn } from "@/lib/utils";
import { rateAction } from "./actions";
import { useRoundXp } from "./round-xp";

/**
 * One side of the Card. Both stack in one place and turn together; the
 * side facing away is hidden, so only one is ever seen.
 */
const face =
  "relative flex flex-col overflow-hidden rounded-2xl bg-card text-center ring-1 ring-foreground/10 backface-hidden";

/**
 * Hides the side facing away outright: Safari on iOS can leave what is on it
 * showing, mirrored, through the other side, whatever backface-hidden says.
 * With `animate`, the sides change over as the Card stands edge-on, which
 * ease-out reaches 100ms into its 500ms turn. Buttons and badges animate
 * every property, so they would fade out late: here, only their colours do.
 */
function faceShown(shown: boolean, animate: boolean) {
  return cn(
    !shown && "invisible",
    "[&_[data-slot=badge]]:transition-colors [&_[data-slot=button]]:transition-colors",
    animate && "transition-[visibility] delay-100 duration-0 motion-reduce:transition-none",
  );
}

/** Content over a face's FlipButton, so its own buttons stay on top. */
const onTop = "relative z-10";

/**
 * The whole of a face, so the Card can be turned from the keyboard and
 * named for a screen reader; its click is the Card's, caught above it.
 */
function FlipButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      data-flip
      aria-label={label}
      className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  );
}

const ratings: { rating: Rating; label: string }[] = [
  { rating: "again", label: "Quên rồi" },
  { rating: "hard", label: "Mơ hồ" },
  { rating: "good", label: "Đã nhớ" },
  { rating: "easy", label: "Quá dễ" },
];

export function ReviewCard({ item, accent }: { item: ReviewItem; accent: Accent }) {
  return (
    <AccentContext value={accent}>
      <Card item={item} />
    </AccentContext>
  );
}

/** The Card under review, in the Learner's accent from AccentContext. */
function Card({ item }: { item: ReviewItem }) {
  const [flipped, setFlipped] = useState(false);
  /** Whether the Card turns with a flip; off for the reset after a rating. */
  const [animate, setAnimate] = useState(false);
  /** Ratings made of this Card, so it says the Word again when it comes straight back. */
  const [showings, setShowings] = useState(0);
  const [pending, startTransition] = useTransition();
  const round = useRoundXp();
  const { word } = item;

  function flip() {
    setAnimate(true);
    setFlipped((f) => !f);
  }

  function rate(rating: Rating) {
    if (pending) return;
    startTransition(async () => {
      round.rated(await rateAction(item.wordId, rating));
      // The same Card can come straight back: start face down at once, so
      // its answer never shows on the way round.
      setAnimate(false);
      setShowings((n) => n + 1);
      setFlipped(false);
    });
  }

  // Space or Enter turns the Card either way; 1–4 rate it.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      // Leave Space and Enter to another control in focus, such as a rating.
      const target = event.target as HTMLElement;
      const onOtherControl =
        target.closest("button, a, input, textarea, select") && !target.closest("[data-flip]");
      if ((event.key === " " || event.key === "Enter") && !onOtherControl) {
        event.preventDefault();
        flip();
      } else if (flipped && ["1", "2", "3", "4"].includes(event.key)) {
        rate(ratings[Number(event.key) - 1].rating);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // The Word as a Learn Session shows it: term and both accents. The front
  // says it aloud as the Card comes up, as a lesson does, and leaves the part
  // of speech to the back, so it gives nothing away.
  const wordFace = (back: boolean) => (
    <div className={onTop}>
      <WordFace word={word} partOfSpeech={back} autoPlay={!back} />
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Both faces share one grid cell, so the Card is as tall as its back. */}
      <div className="flex flex-1 flex-col perspective-[1600px]">
        {/* A tap anywhere on the Card turns it, bar its own buttons and links.
            It is caught here: once turned, a tap lands on this, not on a face. */}
        <div
          onClick={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("a, button") && !target.closest("[data-flip]")) return;
            flip();
          }}
          className={cn(
            "grid flex-1 cursor-pointer transform-3d *:col-start-1 *:row-start-1",
            flipped && "rotate-y-180",
            animate && "transition-transform duration-500 ease-out motion-reduce:transition-none",
          )}
        >
          <section
            aria-hidden={flipped}
            inert={flipped}
            className={cn(face, "items-center justify-center px-5 py-8 sm:px-8", faceShown(!flipped, animate))}
          >
            <FlipButton label="Lật thẻ" />
            <Fragment key={showings}>{wordFace(false)}</Fragment>
          </section>
          {/* Two halves, like a Learn Session's card: the Word, then what it means. */}
          <section
            aria-hidden={!flipped}
            aria-live="polite"
            inert={!flipped}
            className={cn(face, "rotate-y-180", faceShown(flipped, animate))}
          >
            <FlipButton label="Lật lại mặt trước" />
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-5 sm:px-8 sm:py-6">
              {wordFace(true)}
            </div>
            <div className={cn(onTop, "flex flex-1 flex-col justify-center border-t px-5 py-5 sm:px-8 sm:py-6")}>
              <WordBack word={word} />
            </div>
          </section>
        </div>
      </div>

      {/* The ratings keep their place face down too, hidden, so nothing
          jumps when the Card turns. */}
      <div
        className={cn("grid grid-cols-4 gap-2", !flipped && "invisible")}
        role="group"
        aria-label="Tự chấm"
        aria-hidden={!flipped}
        inert={!flipped}
      >
        {ratings.map(({ rating, label }, i) => (
          <Button
            key={rating}
            aria-label={`${label}, ôn lại sau ${formatInterval(item.intervals[rating])}`}
            aria-keyshortcuts={String(i + 1)}
            variant={rating === "again" ? "destructive" : "secondary"}
            disabled={pending}
            onClick={() => rate(rating)}
            className="h-16 flex-col items-stretch justify-center gap-1 rounded-xl px-2 text-left sm:px-3"
          >
            <span className="flex items-center justify-between gap-1">
              <span className="text-[13px] font-semibold whitespace-nowrap sm:text-sm">{label}</span>
              {/* Its key, for those with a keyboard; left out on a touch screen, as every
                  KeyHint is, and on a narrow one, where four buttons leave it no room. */}
              <Kbd
                aria-hidden
                className={cn(keycap, "max-sm:hidden pointer-coarse:hidden")}
              >
                {i + 1}
              </Kbd>
            </span>
            <span className="text-xs font-normal opacity-70 tabular-nums">
              {formatInterval(item.intervals[rating])}
            </span>
          </Button>
        ))}
      </div>

      {/* How to turn the Card, one line in one size whichever face is up. */}
      <p className="-mt-1 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
        <span className="hidden pointer-coarse:inline">Chạm vào thẻ để {flipped ? "lật lại" : "lật thẻ"}</span>
        <span className="flex items-center gap-1.5 pointer-coarse:hidden">
          Click hoặc ấn <Kbd>Space</Kbd> để {flipped ? "lật lại" : "lật thẻ"}
        </span>
      </p>
    </div>
  );
}
