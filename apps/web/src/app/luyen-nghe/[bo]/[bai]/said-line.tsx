"use client";

import type { RefObject } from "react";
import { Volume2 } from "lucide-react";
import { playAudio } from "@/components/word-audio-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { Accent, DictationLineToStudy } from "@flumii/core";
import { dictationWords } from "@flumii/core/dictation-text";
import { cn } from "@/lib/utils";
import { keepFocus } from "./keep-focus";

/** The label of each accent beside how a word is said in it. */
const ACCENT_NAMES = { uk: "UK", us: "US" } as const satisfies Record<Accent, string>;

/**
 * The line as written, large. A word whose pronunciation is known is
 * underlined with dots: clicking it says it in `accent` and opens how it
 * is said in both accents, in IPA, each to hear. Read out, it is the line
 * alone, then a button for each word.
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
  if (Object.keys(pronunciations).length === 0) {
    return (
      <p lang="en" className={cn(text, "text-balance")}>
        {english}
      </p>
    );
  }
  // A word keeps the punctuation beside it, as "snow." does.
  const words = english.split(/\s+/).filter(Boolean);
  return (
    <p lang="en" className="flex max-w-2xl flex-wrap justify-center gap-x-0.5 gap-y-2">
      <span className="sr-only">{english}</span>
      {words.map((word, i) => {
        const parts = dictationWords(word).flatMap((part) => pronunciations[part] ?? []);
        const ipa = (shown: Accent) => parts.map((part) => part[shown].ipa).join(" ");
        // A word written as two, as "well-known", has no one file to play.
        const audio = (shown: Accent) => (parts.length === 1 ? parts[0][shown].audio : null);
        const bare = word.replace(/[^\p{L}\p{N}'’-]/gu, "");
        if (parts.length === 0) {
          return (
            <span key={i} aria-hidden className={cn(text, "px-1.5")}>
              {word}
            </span>
          );
        }
        const play = (url: string | null) => url && playAudio(url);
        return (
          <Popover key={i}>
            <PopoverTrigger
              aria-label={`Cách đọc từ ${bare}`}
              className={cn(
                text,
                "cursor-pointer rounded-md px-1.5 underline decoration-muted-foreground/60 decoration-dotted decoration-2 underline-offset-6 transition-colors hover:bg-muted hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted data-popup-open:text-primary",
              )}
              onMouseDown={keepFocus}
              onClick={() => play(audio(accent))}
            >
              {word}
            </PopoverTrigger>
            <PopoverContent initialFocus={false} finalFocus={answer} className="w-auto min-w-52 gap-1 p-2">
              <PopoverTitle className="px-1 text-base font-semibold" lang="en">
                {bare}
              </PopoverTitle>
              {(oneAccent ? [accent] : ([accent, accent === "uk" ? "us" : "uk"] as const)).map((each) => (
                <div key={each} className="flex items-center gap-3 rounded-md px-1 py-0.5">
                  {!oneAccent && (
                    <Badge variant="outline" className="w-9 justify-center">
                      {ACCENT_NAMES[each]}
                    </Badge>
                  )}
                  <span lang="en" className="flex-1 text-base">
                    /{ipa(each)}/
                  </span>
                  {audio(each) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={oneAccent ? `Nghe từ ${bare}` : each === "uk" ? "Nghe giọng Anh-Anh" : "Nghe giọng Anh-Mỹ"}
                      onMouseDown={keepFocus}
                      onClick={() => play(audio(each))}
                    >
                      <Volume2 />
                    </Button>
                  )}
                </div>
              ))}
            </PopoverContent>
          </Popover>
        );
      })}
    </p>
  );
}
