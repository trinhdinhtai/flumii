import type { ReactNode } from "react";
import { CircleX } from "lucide-react";
import { revealDictationLine, type DictationMistake, type WordRange } from "@/core/dictation-text";
import { cn } from "@/lib/utils";

/** A run of letters typed as one word, with what may stand inside it. */
const WORD = /[\p{L}\p{N}\p{M}'’]+/gu;

/**
 * What is wrong and where, in words a screen reader reads out too, without
 * the right words: only what the Learner typed is quoted.
 */
function describeMistake({ kind, from, to, letter }: DictationMistake, typed: string): string {
  const quoted = `“${typed.slice(from, to)}”`;
  switch (kind) {
    case "wrong-word":
      return `Từ ${quoted} chưa đúng.`;
    case "missing-word": {
      const before = typed.slice(0, from).match(WORD)?.at(-1);
      return before ? `Còn thiếu từ sau “${before}”.` : "Còn thiếu từ ở đầu câu.";
    }
    case "extra-word":
      return `Từ ${quoted} bị thừa.`;
    case "joined-words":
      return `${quoted} là nhiều từ bị viết dính, hãy tách ra.`;
    case "split-word":
      return `${quoted} là một từ bị viết tách, hãy viết liền.`;
    case "wrong-letter": {
      if (!letter) return `Từ ${quoted} sai một chữ cái.`;
      const lettersBefore = typed.slice(from, letter.from).match(/[\p{L}\p{N}]/gu)?.length ?? 0;
      return `Từ ${quoted} sai một chữ cái, chữ thứ ${lettersBefore + 1}.`;
    }
  }
}

/**
 * The first mistake in a typed Dictation Line, said in words; MistakeMark
 * marks it in the box. Revealed, the line is shown up to the right words
 * there, with later words masked.
 */
export function MistakeFeedback({
  mistake,
  typed,
  english,
  revealed,
}: {
  mistake: DictationMistake;
  typed: string;
  english: string;
  revealed: boolean;
}) {
  return (
    <>
      <p className="flex items-center gap-2 font-medium text-destructive">
        <CircleX aria-hidden className="size-5 shrink-0" />
        {describeMistake(mistake, typed)}
      </p>
      {revealed && (
        <p className="text-balance">
          <span className="text-sm text-muted-foreground">Đáp án: </span>
          <RevealedLine english={english} answer={mistake.answer} />
        </p>
      )}
    </>
  );
}

/**
 * The typed words at fault, marked for the kind of mistake by more than a
 * colour, on the copy of the text laid under the box: their letters are
 * clear, and nothing here may take more room than the letters above it.
 */
export function MistakeMark({ mistake, typed }: { mistake: DictationMistake; typed: string }): ReactNode {
  const { kind, from, to, letter } = mistake;
  if (kind === "missing-word") {
    // A bar standing in the gap, taking no room of its own.
    return (
      <span className="relative">
        <span className="absolute top-[0.15em] -left-0.5 h-[1.1em] w-1 rounded-full bg-destructive" />
      </span>
    );
  }
  const word = typed.slice(from, to);
  if (kind === "wrong-letter" && letter) {
    return (
      <span className="rounded-sm bg-destructive/15">
        {typed.slice(from, letter.from)}
        <span className="underline decoration-destructive decoration-2 underline-offset-4">
          {typed.slice(letter.from, letter.to)}
        </span>
        {typed.slice(letter.to, to)}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "rounded-sm bg-destructive/15 decoration-destructive decoration-2",
        kind === "extra-word" ? "line-through" : "underline decoration-wavy underline-offset-4",
      )}
    >
      {word}
    </span>
  );
}

/** The line up to the right words at a mistake, every later letter a `*`. */
function RevealedLine({ english, answer }: { english: string; answer: WordRange }) {
  const parts = revealDictationLine(english, answer);
  // Past the first masked word, punctuation alone is not worth reading out.
  const firstMasked = parts.findIndex(({ part }) => part === "masked");
  return (
    <span lang="en" className="font-medium">
      {parts.map(({ text, part }, i) =>
        part === "masked" ? (
          // Read out, rows of stars say nothing useful: the note below says it once.
          <span key={i} aria-hidden className="tracking-widest text-muted-foreground">
            {text}
          </span>
        ) : (
          <span
            key={i}
            aria-hidden={(firstMasked >= 0 && i > firstMasked) || undefined}
            className={cn(part === "answer" && "font-semibold text-primary underline decoration-2 underline-offset-4")}
          >
            {text}
          </span>
        ),
      )}
      {firstMasked >= 0 && (
        <span lang="vi" className="sr-only">
          {" "}
          (các từ sau còn che)
        </span>
      )}
    </span>
  );
}
