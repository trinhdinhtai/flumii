"use client";

import type { ReactNode, RefObject } from "react";
import { Volume2 } from "lucide-react";
import { ACCENTS } from "@/app/ipa";
import { playAudio } from "@/components/word-audio-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { bareWord, pressedText, type Accent, type DictationLineToStudy } from "@flumii/core";
import { dictationWords } from "@flumii/core/dictation-text";
import { cn } from "@/lib/utils";
import { keepFocus } from "./keep-focus";
import { WordMeanings } from "./word-meanings";

/**
 * The line as written, large. Its words are underlined with dots: pressing
 * one says it in `accent` and opens how it is said in both accents, in IPA,
 * each to hear, and what it means. A number in digits is only said, and one
 * without a pronunciation cannot be pressed. Read out, it is the line alone,
 * then a button for each word.
 */
export function SaidLine({
  english,
  pronunciations,
  accent,
  oneAccent,
  answer,
}: {
  english: string;
  pronunciations: DictationLineToStudy["pronunciations"];
  accent: Accent;
  /** Whether only `accent` shows, unnamed: a song is sung in one, not read out in either (ADR 0009). */
  oneAccent: boolean;
  /** Where focus goes back to, so Enter still goes on to the next line. */
  answer: RefObject<HTMLTextAreaElement | null>;
}) {
  const text = "text-2xl font-semibold tracking-tight sm:text-3xl";
  // A word keeps the punctuation beside it, as "snow." does.
  const words = english.split(/\s+/).filter(Boolean);
  return (
    <p lang="en" className="flex max-w-2xl flex-wrap justify-center gap-x-0.5 gap-y-2">
      <span className="sr-only">{english}</span>
      {words.map((word, i) => {
        const parts = dictationWords(word).flatMap((part) => pronunciations[part] ?? []);
        const hasMeaning = pressedText(word) !== "";
        if (parts.length === 0 && !hasMeaning) {
          return (
            <span key={i} aria-hidden className={cn(text, "px-1.5")}>
              {word}
            </span>
          );
        }
        // A word written as two, as "well-known", has no one file to play.
        const audio = (shown: Accent) => (parts.length === 1 ? parts[0][shown].audio : null);
        const bare = bareWord(word);
        return (
          <PressedWord
            key={i}
            bare={bare}
            label={`${hasMeaning ? "Tra" : "Cách đọc"} từ ${bare}`}
            className={cn(
              text,
              "cursor-pointer rounded-md px-1.5 underline decoration-muted-foreground/60 decoration-dotted decoration-2 underline-offset-6 transition-colors hover:bg-muted hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted data-popup-open:text-primary",
            )}
            onPress={() => {
              const url = audio(accent);
              if (url) playAudio(url);
            }}
            answer={answer}
            about={
              <>
                {parts.length > 0 && (
                  <Pronunciations bare={bare} parts={parts} audio={audio} accent={accent} oneAccent={oneAccent} />
                )}
                {hasMeaning && <WordMeanings word={word} />}
              </>
            }
          >
            {word}
          </PressedWord>
        );
      })}
    </p>
  );
}

/** How a word is said, in IPA and to hear: in `accent` first, then the other unless `oneAccent`. */
function Pronunciations({
  bare,
  parts,
  audio,
  accent,
  oneAccent,
}: {
  bare: string;
  /** How each word it is made of is said. */
  parts: DictationLineToStudy["pronunciations"][string][];
  /** The file that says it whole, if any. */
  audio: (accent: Accent) => string | null;
  accent: Accent;
  oneAccent: boolean;
}) {
  const shown = ACCENTS.filter((each) => !oneAccent || each.accent === accent).sort(
    (a, b) => Number(b.accent === accent) - Number(a.accent === accent),
  );
  return (
    <div className="flex flex-col gap-1">
      {shown.map((each) => {
        const url = audio(each.accent);
        return (
          <div key={each.accent} className="flex min-h-7 items-center gap-3">
            {!oneAccent && (
              <Badge variant="outline" className="w-9 justify-center">
                {each.short}
              </Badge>
            )}
            <span lang="en" className="flex-1 text-base">
              /{parts.map((part) => part[each.accent].ipa).join(" ")}/
            </span>
            {url && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="pointer-coarse:size-11"
                aria-label={oneAccent ? `Nghe từ ${bare}` : `Nghe giọng ${each.label}`}
                onMouseDown={keepFocus}
                onClick={() => playAudio(url)}
              >
                <Volume2 />
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * A word of a line, `children`, that opens what there is to say `about` it:
 * beside it, or on phones and upright tablets in a drawer from the bottom.
 */
function PressedWord({
  bare,
  label,
  className,
  onPress,
  answer,
  about,
  children,
}: {
  /** The word without the punctuation beside it. */
  bare: string;
  /** What pressing it does, for screen readers. */
  label: string;
  className: string;
  onPress: () => void;
  /** Where focus goes back to. */
  answer: RefObject<HTMLTextAreaElement | null>;
  about: ReactNode;
  children: string;
}) {
  const touch = useTouchLayout();
  const trigger = {
    "aria-label": label,
    className,
    onMouseDown: keepFocus,
    onClick: onPress,
  };

  if (touch) {
    return (
      <Drawer showSwipeHandle>
        <DrawerTrigger {...trigger}>{children}</DrawerTrigger>
        <DrawerContent finalFocus={answer}>
          <DrawerHeader>
            <DrawerTitle lang="en" className="text-xl font-semibold">
              {bare}
            </DrawerTitle>
          </DrawerHeader>
          <div className="mx-auto flex w-full max-w-lg flex-col gap-3 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-base">
            {about}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover>
      <PopoverTrigger {...trigger}>{children}</PopoverTrigger>
      <PopoverContent initialFocus={false} finalFocus={answer} className="gap-2 p-3">
        <PopoverTitle className="text-base font-semibold" lang="en">
          {bare}
        </PopoverTitle>
        {about}
      </PopoverContent>
    </Popover>
  );
}
