"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { bareWord, plainApostrophes, type PressedWord, type PressedWordPart } from "@flumii/core";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { WordTags } from "@/components/word-tags";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { keepFocus } from "./keep-focus";

/** How long a look-up takes before a screen reader is told of it. */
const SLOW_MS = 300;

/** What the Dictionary has for a word pressed; "failed" when it could not be asked. */
type Answer = PressedWordPart[] | "failed";

async function ask(word: string, signal: AbortSignal): Promise<Answer> {
  try {
    const response = await fetch(`/api/tu-dien/tu-trong-cau?${new URLSearchParams({ tu: word })}`, { signal });
    if (response.ok) return (await response.json()) as PressedWordPart[];
  } catch {
    // Offline, or closed meanwhile, which the caller knows.
  }
  return "failed";
}

/** `text`, a part of `word` as it is looked up, as the line writes it: "Tom" for the "tom" of "Tom's". */
function asWritten(word: string, text: string): string {
  const bare = bareWord(word).normalize("NFC");
  const from = plainApostrophes(bare.toLowerCase()).indexOf(text);
  return from < 0 ? text : bare.slice(from, from + text.length);
}

/** One Word found, after a line on its Base Form when `form` is a form of it. */
function Meaning({ found, form }: { found: PressedWord; form: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      {form && (
        <p className="text-sm text-muted-foreground">
          <span lang="en">{form}</span> là một dạng của{" "}
          <span lang="en" className="font-semibold text-foreground">
            {found.term}
          </span>
        </p>
      )}
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">{partOfSpeechLabel(found.partOfSpeech)}</span>
        <WordTags word={found} />
      </p>
      <p className="text-base text-pretty">{found.meaning}</p>
    </div>
  );
}

/** What the Dictionary has for one part of `word`, under that part when it is not all of it. */
function Part({ word, part }: { word: string; part: PressedWordPart }) {
  const written = asWritten(word, part.text);
  return (
    <div className="flex flex-col gap-3">
      {written !== bareWord(word) && (
        <p lang="en" className="text-base font-semibold">
          {written}
        </p>
      )}
      {part.words.map((found, i) => (
        <Meaning
          key={found.id}
          found={found}
          // Said once for each Base Form, whatever its parts of speech.
          form={found.viaBaseForm && found.term !== part.words[i - 1]?.term ? written : null}
        />
      ))}
      {part.words.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Thư viện chưa có từ “<span lang="en">{written}</span>”.
        </p>
      )}
    </div>
  );
}

/** What `word`, pressed in a line, means: looked up in the Dictionary each time this shows. */
export function WordMeanings({ word }: { word: string }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** Whether the look-up is worth telling of: said later than this shows, or a screen reader would miss it. */
  const [slow, setSlow] = useState(false);
  /** Bumped to ask again. */
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const asked = new AbortController();
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    void ask(word, asked.signal).then((found) => {
      if (!asked.signal.aborted) setAnswer(found);
    });
    return () => {
      clearTimeout(timer);
      asked.abort();
    };
  }, [word, tries]);

  function askAgain() {
    setAnswer(null);
    setSlow(false);
    setTries(tries + 1);
  }

  return (
    <div aria-live="polite" className="flex flex-col gap-3 border-t pt-3">
      {answer === null ? (
        <div className="flex flex-col gap-2">
          {slow && <span className="sr-only">Đang tra nghĩa…</span>}
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-40" />
        </div>
      ) : answer === "failed" ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">
            Chưa tra được nghĩa. Hãy kiểm tra kết nối mạng rồi thử lại.
          </p>
          <Button variant="outline" size="sm" className="pointer-coarse:h-11" onMouseDown={keepFocus} onClick={askAgain}>
            <RotateCcw data-icon="inline-start" aria-hidden />
            Thử lại
          </Button>
        </div>
      ) : (
        answer.map((part) => <Part key={part.text} word={word} part={part} />)
      )}
    </div>
  );
}
