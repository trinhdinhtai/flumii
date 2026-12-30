"use client";

import Link from "next/link";
import { useState } from "react";
import { ACCENTS, Ipa } from "@/app/ipa";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { WordAudioButton } from "@/components/word-audio-button";
import { ExampleBox } from "@/components/word-example";
import { cn } from "@/lib/utils";
import { Confetti } from "./scene";
import { Sloth, type Mood } from "./sloth";
import { WORDS } from "./words";

// FIRST_REVIEW_INTERVALS of packages/core/src/daily-review.ts.
const RATINGS = [
  { label: "Quên rồi", wait: "10 phút" },
  { label: "Mơ hồ", wait: "1 ngày" },
  { label: "Đã nhớ", wait: "2 ngày" },
  { label: "Quá dễ", wait: "1 tuần" },
];

/** How the sloth takes each rating, by its wait. Forgetting is no failure. */
const REACTIONS: Record<string, { mood: Mood; say: string[] }> = {
  "10 phút": { mood: "caring", say: ["Không sao,", "lát ôn lại nhé!"] },
  "1 ngày": { mood: "awake", say: ["Gần nhớ rồi,", "mai gặp lại!"] },
  "2 ngày": { mood: "glad", say: ["Giỏi quá!"] },
  "1 tuần": { mood: "glad", say: ["Dễ ợt luôn!"] },
};

const face =
  "relative flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 backface-hidden";

/** Moves focus to what replaces the control just used, which is gone. */
function takeFocus(node: HTMLElement | null) {
  node?.focus({ preventScroll: true });
}

/** A Card a Visitor can turn and rate, for three Words. Nothing is saved. */
export function TryCard() {
  const [used, setUsed] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [rated, setRated] = useState<string | null>(null);
  const word = WORDS[index];

  function flip() {
    setUsed(true);
    setAnimate(true);
    setFlipped((f) => !f);
  }

  function next() {
    setAnimate(false);
    setFlipped(false);
    setRated(null);
    setIndex((i) => (i + 1) % WORDS.length);
  }

  const shown = (on: boolean) =>
    cn(
      !on && "invisible",
      "[&_[data-slot=badge]]:transition-colors [&_[data-slot=button]]:transition-colors",
      animate && "transition-[visibility] delay-100 duration-0 motion-reduce:transition-none",
    );

  // The back has the meaning to show too, so it keeps to one accent.
  const head = (accents: typeof ACCENTS) => (
    <div className="pointer-events-none relative flex flex-col items-center gap-2 text-center">
      <p lang="en" className="font-term text-4xl font-bold sm:text-5xl">
        {word.term}
      </p>
      <div className="grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-1">
        {accents.map(({ accent, short }) => (
          <div key={accent} className="contents">
            <Badge variant="outline" className="h-6 w-9 justify-center text-xs text-muted-foreground">
              {short}
            </Badge>
            <span className="text-left text-lg text-muted-foreground">
              <Ipa word={word} accent={accent} />
            </span>
            <WordAudioButton
              word={word}
              accent={accent}
              className="pointer-events-auto size-11 rounded-full bg-muted hover:bg-muted-foreground/15"
            />
          </div>
        ))}
      </div>
    </div>
  );

  const turn = (label: string) => (
    <button
      type="button"
      aria-label={label}
      onClick={flip}
      className="absolute inset-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    />
  );

  // The sloth follows along: it asks as the card turns, then answers the rating.
  const done = rated !== null && index === WORDS.length - 1;
  const reaction = done
    ? ({ mood: "glad", say: ["Xong 3 từ rồi,", "giỏi ghê!"] } as const)
    : rated
      ? REACTIONS[rated]
      : flipped
        ? ({ mood: "curious", say: ["Bạn nhớ", "tới đâu?"] } as const)
        : ({ mood: "awake", say: "hello" } as const);

  return (
    <>
      {done && <Confetti />}
      <Sloth
        wave
        headphones
        holding="card"
        bun
        mood={reaction.mood}
        say={typeof reaction.say === "string" ? reaction.say : [...reaction.say]}
        viewBox="-8 -36 226 268"
        className="mx-auto mt-3 -mb-16 sm:mt-6 w-36 sm:w-56 lg:mt-0 lg:mb-12 lg:w-[min(100%,43svh)]"
      />
      <div className="relative mx-auto w-full max-w-lg pb-12 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:self-center lg:pt-2 lg:pb-12">
        <section aria-label="Thử một thẻ từ" className="flex w-full flex-col gap-3">
          <div className="relative perspective-[1600px]">
            {/* The rest of the pile, under the card being tried. */}
            <div aria-hidden className="absolute inset-0 rotate-6 rounded-2xl bg-muted ring-1 ring-foreground/20" />
            <div aria-hidden className="absolute inset-0 -rotate-3 rounded-2xl bg-muted ring-1 ring-foreground/20" />
            <div
              className={cn(
                "grid min-h-72 transform-3d lg:min-h-100 *:col-start-1 *:row-start-1",
                flipped && "rotate-y-180",
                animate && "transition-transform duration-500 ease-out motion-reduce:transition-none",
              )}
            >
              <div inert={flipped} className={cn(face, "items-center justify-center p-6", shown(!flipped))}>
                {turn("Lật thẻ xem nghĩa")}
                <div className="pointer-events-none absolute inset-x-5 top-4 flex justify-between text-sm text-muted-foreground">
                  <span>{word.purpose}</span>
                  <span className="tabular-nums">
                    <span className="sr-only">Từ </span>
                    {index + 1}/{WORDS.length}
                  </span>
                  <span>{word.level}</span>
                </div>
                <div className="max-lg:pb-8">{head(ACCENTS)}</div>
                <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center text-sm text-muted-foreground max-lg:hidden">
                  Bạn có nhớ nghĩa của từ này?
                </p>
              </div>
              <div inert={!flipped} className={cn(face, "rotate-y-180", shown(flipped))}>
                {turn("Lật lại mặt trước")}
                <div className="flex flex-1 items-center justify-center p-3">{head(ACCENTS.slice(0, 1))}</div>
                <div className="pointer-events-none relative border-t p-4 sm:px-6">
                  <div className="flex flex-col gap-4 text-left">
                    <p className="text-2xl font-semibold text-pretty sm:text-3xl">{word.meaning}</p>
                    <ExampleBox word={word} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* One place for the ratings, then for what the rating did, so nothing jumps. */}
          <div aria-live="polite" className="relative mt-2 grid min-h-19 items-start lg:items-center">
            {done ? (
              <div className="flex flex-col gap-2">
                <p>Xong 3 từ! Đăng nhập để được nhắc ôn.</p>
                <div className="flex gap-2">
                  <Button variant="secondary" className="h-11 px-4" onClick={next}>
                    Thử lại
                  </Button>
                  <Link ref={takeFocus} href="/dang-nhap" className={cn(buttonVariants(), "h-11 flex-1 px-4")}>
                    Bắt đầu học miễn phí
                  </Link>
                </div>
              </div>
            ) : rated ? (
              <div className="flex flex-col gap-2">
                <p>
                  Flumii sẽ hỏi lại{" "}
                  <span lang="en" className="font-semibold">
                    {word.term}
                  </span>{" "}
                  sau <span className="font-semibold whitespace-nowrap">{rated}</span>.
                </p>
                <div className="flex gap-2">
                  <Button variant="secondary" className="h-11 px-4" onClick={() => setRated(null)}>
                    Chấm lại
                  </Button>
                  <Button ref={takeFocus} variant="outline" className="h-11 flex-1 px-4" onClick={next}>
                    Thử từ khác
                  </Button>
                </div>
              </div>
            ) : flipped ? (
              <div ref={takeFocus} tabIndex={-1} role="group" aria-label="Tự chấm" className="grid grid-cols-4 gap-2 outline-none">
                {RATINGS.map(({ label, wait }, i) => (
                  <Button
                    key={label}
                    variant={i === 0 ? "destructive" : "secondary"}
                    aria-label={`${label}, ôn lại sau ${wait}`}
                    onClick={() => setRated(wait)}
                    className={cn(
                      "h-16 flex-col items-start justify-center gap-1 rounded-xl px-2 sm:px-3 lg:px-2 xl:px-3",
                      // Its own tint lets the leaves behind show through the words.
                      i === 0 &&
                      "bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))] hover:bg-[color-mix(in_oklab,var(--destructive)_18%,var(--card))] dark:bg-[color-mix(in_oklab,var(--destructive)_14%,var(--card))] dark:hover:bg-[color-mix(in_oklab,var(--destructive)_22%,var(--card))]",
                    )}
                  >
                    <span className="text-xs font-semibold sm:text-sm lg:text-xs xl:text-sm">{label}</span>
                    <span className="text-xs font-normal">{wait}</span>
                  </Button>
                ))}
              </div>
            ) : (
              // On small screens it is drawn up onto the card, into the first screen.
              <Button
                ref={used ? takeFocus : undefined}
                variant="secondary"
                className="h-11 text-base max-lg:mx-4 max-lg:-translate-y-20"
                onClick={flip}
              >
                Xem nghĩa
              </Button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
