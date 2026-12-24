"use client";

import { createContext, use, useEffect, useState, type RefObject } from "react";
import { PenLine, RotateCcw, Sparkles } from "lucide-react";
import { bareWord, newWordTerm, writtenPart, type PressedWord, type PressedWordPart } from "@flumii/core";
import { useNewWord } from "@/app/new-word-context";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { WordTags } from "@/components/word-tags";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { keepFocus } from "./keep-focus";

/** What the pressed word around offers what it shows. */
export const PressedWordContext = createContext<{
  /** Closes what it shows for a form that takes its place, and the focus. */
  leave: () => void;
  /** Where focus goes once that form closes. */
  returnTo?: RefObject<HTMLElement | null>;
}>({ leave: () => {} });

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

/**
 * The ways to add `written`: drafted by AI where that is set up, or written
 * by hand. Large when there is no Word for it, small when one was `found`.
 */
function AddPartOffer({
  written,
  found,
  onAdd,
}: {
  written: string;
  found: boolean;
  onAdd: (draft: boolean) => void;
}) {
  const { canDraftWords } = useNewWord();
  const look = found
    ? ({ variant: "ghost", size: "sm", className: "text-muted-foreground pointer-coarse:h-11" } as const)
    : ({ size: "lg", className: "w-full pointer-coarse:h-11" } as const);
  return (
    <div role="group" aria-label={`Thêm từ ${written}`} className="flex flex-col gap-1">
      {found && <p className="text-xs text-muted-foreground">Không thấy nghĩa bạn cần?</p>}
      <div className={found ? "-mx-2.5 flex flex-wrap" : "flex flex-col gap-2"}>
        {canDraftWords && (
          <Button {...look} onMouseDown={keepFocus} onClick={() => onAdd(true)}>
            <Sparkles data-icon="inline-start" aria-hidden />
            Soạn bằng AI
          </Button>
        )}
        <Button variant="outline" {...look} onMouseDown={keepFocus} onClick={() => onAdd(false)}>
          <PenLine data-icon="inline-start" aria-hidden />
          Tự viết từ này
        </Button>
      </div>
    </div>
  );
}

/**
 * What the Dictionary has for one part of `word`, under that part when it is
 * not all of it, and the ways to add a Word for it.
 */
function Part({
  word,
  part,
  onAdd,
}: {
  word: string;
  part: PressedWordPart;
  onAdd: (draft: boolean) => void;
}) {
  const written = writtenPart(word, part.text);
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
      <AddPartOffer written={written} found={part.words.length > 0} onAdd={onAdd} />
    </div>
  );
}

/**
 * What the `at`-th of the `words` of a line, pressed there, means: looked up
 * in the Dictionary each time this shows. A Word can be added for it in a
 * form that takes the place of this: written by hand, it starts with the
 * line as its `example`; drafted by AI, it gets one of its own.
 */
export function WordMeanings({
  words,
  at,
  example,
  exampleTranslation,
}: {
  words: string[];
  at: number;
  example: string;
  exampleTranslation: string;
}) {
  const word = words[at];
  const { addWord } = useNewWord();
  const { leave, returnTo } = use(PressedWordContext);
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
        answer.map((part) => (
          <Part
            key={part.text}
            word={word}
            part={part}
            onAdd={(draft) => {
              // One layer at a time.
              leave();
              const term = newWordTerm(words, at, part.text);
              addWord({ term, draft, returnTo, ...(!draft && { example, exampleTranslation }) });
            }}
          />
        ))
      )}
    </div>
  );
}
