"use client";

import { Fragment, memo, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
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
import { PressedWordContext, WordMeanings } from "./word-meanings";

/** How a line and its words are set: `large` on its own, as in Từng câu, or `text` among others, as in Cả bài. */
const SIZES = {
  large: {
    line: "flex max-w-2xl flex-wrap justify-center gap-x-0.5 gap-y-2",
    word: "px-1.5 text-2xl font-semibold tracking-tight sm:text-3xl",
    pressed: "decoration-2 underline-offset-6",
  },
  text: {
    line: "text-base font-medium text-pretty",
    word: "",
    // A little larger to press than it looks, without moving the text.
    pressed: "-m-0.5 p-0.5 underline-offset-4",
  },
};

/**
 * The line as written, set in `size`. Its words are underlined with dots: pressing
 * one says it in `accent` and opens how it is said in both accents, in IPA,
 * each to hear, and what it means, to save to a Word List or, when the library
 * does not have it, to add. A number in digits is only said, and one without a
 * pronunciation cannot be pressed. Read out, it is the line alone, then a
 * button for each word.
 *
 * Kept as it is while its props are: a lesson has hundreds of words, too many
 * to render again each time Cả bài goes on to another line.
 */
export const SaidLine = memo(function SaidLine({
  english,
  vietnamese,
  pronunciations,
  accent,
  oneAccent,
  size,
  answer,
  onLookUp,
}: {
  english: string;
  /** Its translation, which goes with it as the example of a Word added. */
  vietnamese: string;
  pronunciations: DictationLineToStudy["pronunciations"];
  accent: Accent;
  /** Whether only `accent` shows, unnamed: a song is sung in one, not read out in either (ADR 0009). */
  oneAccent: boolean;
  size: keyof typeof SIZES;
  /** Where focus goes back to, so Enter still goes on to the next line; the word pressed when left out. */
  answer?: RefObject<HTMLTextAreaElement | null>;
  /** Called as what there is on a word shows, and again once it is gone. Never a new function, or the line renders again. */
  onLookUp?: (shows: boolean) => void;
}) {
  const styles = SIZES[size];
  // A word keeps the punctuation beside it, as "snow." does. The space after
  // each is where a line set as text wraps; the large one does without.
  const words = english.split(/\s+/).filter(Boolean);
  return (
    <p lang="en" className={styles.line}>
      <span className="sr-only">{english}</span>
      {words.map((word, i) => {
        const parts = dictationWords(word).flatMap((part) => pronunciations[part] ?? []);
        const hasMeaning = pressedText(word) !== "";
        if (parts.length === 0 && !hasMeaning) {
          return (
            <Fragment key={i}>
              <span aria-hidden className={styles.word}>
                {word}
              </span>{" "}
            </Fragment>
          );
        }
        // A word written as two, as "well-known", has no one file to play.
        const audio = (shown: Accent) => (parts.length === 1 ? parts[0][shown].audio : null);
        const bare = bareWord(word);
        return (
          <Fragment key={i}>
            <PressedWord
              bare={bare}
              label={`${hasMeaning ? "Tra" : "Cách đọc"} từ ${bare}`}
              className={cn(
                styles.word,
                styles.pressed,
                "cursor-pointer rounded-md underline decoration-muted-foreground/60 decoration-dotted transition-colors hover:bg-muted hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted data-popup-open:text-primary",
              )}
              onPress={() => {
                const url = audio(accent);
                if (url) playAudio(url);
              }}
              answer={answer}
              about={
                <>
                  {onLookUp && <WhileShown onChange={onLookUp} />}
                  {parts.length > 0 && (
                    <Pronunciations bare={bare} parts={parts} audio={audio} accent={accent} oneAccent={oneAccent} />
                  )}
                  {hasMeaning && (
                    <WordMeanings words={words} at={i} example={english} exampleTranslation={vietnamese} />
                  )}
                </>
              }
            >
              {word}
            </PressedWord>{" "}
          </Fragment>
        );
      })}
    </p>
  );
});

/** Tells `onChange` as it shows and as it goes, however that comes about. */
function WhileShown({ onChange }: { onChange: (shows: boolean) => void }) {
  useEffect(() => {
    onChange(true);
    return () => onChange(false);
  }, [onChange]);
  return null;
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
  /** Where focus goes back to; this word when left out. */
  answer?: RefObject<HTMLTextAreaElement | null>;
  about: ReactNode;
  children: string;
}) {
  const touch = useTouchLayout();
  const pressed = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  /** Whether this last closed for the form for a new Word. */
  const leftForForm = useRef(false);
  const returnTo = answer ?? pressed;
  const root = {
    open,
    onOpenChange: (next: boolean) => {
      leftForForm.current = false;
      setOpen(next);
    },
  };
  const finalFocus = () => (leftForForm.current ? false : returnTo.current);
  function leave() {
    leftForForm.current = true;
    setOpen(false);
  }
  const shown = <PressedWordContext value={{ leave, returnTo }}>{about}</PressedWordContext>;
  const trigger = {
    ref: pressed,
    "aria-label": label,
    className,
    onMouseDown: keepFocus,
    onClick: onPress,
  };

  if (touch) {
    return (
      <Drawer {...root} showSwipeHandle>
        <DrawerTrigger {...trigger}>{children}</DrawerTrigger>
        <DrawerContent finalFocus={finalFocus}>
          <DrawerHeader>
            <DrawerTitle lang="en" className="text-xl font-semibold">
              {bare}
            </DrawerTitle>
          </DrawerHeader>
          <div className="mx-auto flex w-full max-w-lg flex-col gap-3 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-base">
            {shown}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover {...root}>
      <PopoverTrigger {...trigger}>{children}</PopoverTrigger>
      <PopoverContent initialFocus={false} finalFocus={finalFocus} className="gap-2 p-3">
        <PopoverTitle className="text-base font-semibold" lang="en">
          {bare}
        </PopoverTitle>
        {shown}
      </PopoverContent>
    </Popover>
  );
}
