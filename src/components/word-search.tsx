"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck, Search, X } from "lucide-react";
import { MAX_LOOK_UP_RESULTS, soughtTerm, type DictionaryWord } from "@/core";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { Combobox, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

/** How long after the last keystroke the look-up runs. */
const DEBOUNCE_MS = 250;

/** What the Dictionary has for `sought`; no `words` when it could not be asked. */
type Answer = { sought: string; words?: DictionaryWord[] };

async function ask(sought: string, signal?: AbortSignal): Promise<Answer> {
  try {
    const response = await fetch(`/api/tu-dien?tu=${encodeURIComponent(sought)}`, { signal });
    if (response.ok) return { sought, words: await response.json() };
  } catch {
    // Offline, or no longer wanted, which the caller knows.
  }
  return { sought };
}

/**
 * What the Dictionary has for `text`, asked once it has stayed the same for
 * DEBOUNCE_MS. An answer that comes after the text changed is dropped; until
 * the new one comes, the Words of the last that still match stay.
 */
export function useLookUp(text: string) {
  const sought = soughtTerm(text);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!sought) return;
    const asked = new AbortController();
    const timer = setTimeout(async () => {
      const next = await ask(sought, asked.signal);
      if (!asked.signal.aborted) setAnswer(next);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      asked.abort();
    };
  }, [sought]);

  /** Asks again, such as after a Word was saved. What is shown stays when that fails. */
  const reload = useCallback(async () => {
    const next = await ask(sought);
    if (next.words) setAnswer((current) => (current?.sought === sought ? next : current));
  }, [sought]);

  const answered = answer?.sought === sought;
  return {
    sought,
    /** Whether the answer for this very text is here. */
    answered,
    failed: answered && !answer.words,
    words: sought
      ? (answer?.words ?? []).filter((word) => answered || matchAt(word.term, sought) >= 0)
      : [],
    reload,
  };
}

/**
 * Where `term` has `sought`, at the start of one of its words as the core
 * matches it, or -1.
 */
function matchAt(term: string, sought: string) {
  return ` ${term.toLowerCase()}`.indexOf(` ${sought}`);
}

/**
 * The Dictionary's search box over the Words `found` for its text, to choose
 * one by keyboard or touch. It fills the height it is given. `beside` stands
 * next to the Words, such as the one being looked at, and `action` on each
 * of them, for the pointer alone: the arrow keys pass it by.
 */
export function WordSearch({
  text,
  onTextChange,
  found: { sought, answered, failed, words },
  current,
  onMove,
  onChoose,
  beside,
  action,
}: {
  text: string;
  onTextChange: (text: string) => void;
  found: ReturnType<typeof useLookUp>;
  /** The id of the Word shown `beside`, marked in the list. */
  current?: string;
  /** Called as the arrow keys move to a Word. */
  onMove?: (word: DictionaryWord) => void;
  onChoose: (word: DictionaryWord) => void;
  beside?: ReactNode;
  action?: (word: DictionaryWord) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const message = !answered
    ? "Đang tìm…"
    : failed
      ? "Chưa tra được từ. Hãy kiểm tra kết nối mạng rồi thử lại."
      : `Thư viện chưa có từ “${text.trim()}”.`;

  // A full answer may have left some out.
  const count =
    words.length < MAX_LOOK_UP_RESULTS
      ? `${words.length} kết quả`
      : `${words.length} kết quả phù hợp nhất`;

  return (
    <Combobox
      inline
      open
      items={words}
      filter={null}
      autoHighlight
      highlightItemOnHover={false}
      value={null}
      onItemHighlighted={(word: DictionaryWord | undefined, { reason }) => {
        if (word && reason === "keyboard") onMove?.(word);
      }}
      onValueChange={(word: DictionaryWord | null, details) => {
        if (!word) return;
        // Enter on the matches of an earlier text would choose the wrong one.
        if (!answered && details.event.type === "keydown") details.cancel();
        else onChoose(word);
      }}
      itemToStringLabel={(word: DictionaryWord) => word.term}
      inputValue={text}
      onInputValueChange={(value, { reason }) => {
        // Choosing a Word also fills the box; the text stays what was typed.
        if (reason === "input-change") onTextChange(value);
      }}
    >
      <div ref={box} className="shrink-0 px-4 pb-4 lg:px-5">
        <ComboboxInput
          autoFocus
          showTrigger={false}
          placeholder="Ví dụ: meeting"
          aria-label="Tra từ tiếng Anh"
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-11 text-base"
        >
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          {text !== "" && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                aria-label="Xoá chữ đã gõ"
                onClick={() => {
                  onTextChange("");
                  box.current?.querySelector("input")?.focus();
                }}
              >
                <X aria-hidden />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </ComboboxInput>
        {!sought && (
          <p className="pt-3 text-muted-foreground">
            Gõ từ tiếng Anh để tìm kiếm và lưu vào sổ tay.
          </p>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {sought && answered && (words.length > 0 ? count : message)}
      </p>
      {sought && (
        <div className="flex min-h-0 flex-1 border-t">
          {words.length === 0 && (
            <p className="m-auto max-w-sm p-6 text-center text-balance text-muted-foreground">
              {message}
            </p>
          )}
          <div
            className={cn(
              "flex min-w-0 flex-col bg-background",
              words.length === 0 ? "hidden" : beside ? "w-72 shrink-0 border-r" : "flex-1",
            )}
          >
            {/* Read out by the status above. */}
            <p
              aria-hidden
              className="shrink-0 px-4 pt-3 text-xs font-medium text-muted-foreground tabular-nums"
            >
              {count}
            </p>
            <ComboboxList
              aria-label="Các từ tìm thấy"
              className="flex max-h-none min-h-0 flex-1 scroll-py-3 flex-col gap-2 p-3 pt-2"
            >
              {(word: DictionaryWord) => (
                <WordOption
                  key={word.id}
                  word={word}
                  sought={sought}
                  current={word.id === current}
                  action={action?.(word)}
                />
              )}
            </ComboboxList>
          </div>
          {words.length > 0 && beside}
        </div>
      )}
    </Combobox>
  );
}

/**
 * A Word that matches, as a card: its term, part of speech and meaning, a
 * mark when the Learner has learned it, and `action` at the end.
 */
function WordOption({
  word,
  sought,
  current,
  action,
}: {
  word: DictionaryWord;
  sought: string;
  current: boolean;
  action?: ReactNode;
}) {
  return (
    // The action stands over the card, not in it: an option may hold no button.
    <div role="presentation" className="relative shrink-0">
      <ComboboxItem
        value={word}
        className={cn(
          "cursor-pointer flex-col items-stretch gap-0.5 rounded-xl bg-card px-3.5 py-2.5 ring-1 ring-foreground/10 transition-shadow hover:ring-foreground/25 data-highlighted:bg-card data-highlighted:ring-foreground/25",
          action && "pr-13",
          current && "ring-2 ring-primary hover:ring-primary data-highlighted:ring-primary",
        )}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span lang="en" className="min-w-0 text-base leading-snug break-words">
            <Matched term={word.term} sought={sought} />
          </span>
          <span className="shrink-0 text-xs text-muted-foreground!">
            {partOfSpeechLabel(word.partOfSpeech)}
          </span>
          {word.learned && (
            <>
              <CircleCheck
                aria-hidden
                className="size-3.5 shrink-0 self-center stroke-muted-foreground"
              />
              <span className="sr-only">, đã học</span>
            </>
          )}
        </span>
        <span className="truncate text-muted-foreground!">{word.meaning}</span>
        {word.listIds.length > 0 && <span className="sr-only">, đã lưu</span>}
      </ComboboxItem>
      {action && (
        <span className="absolute inset-y-0 right-2 flex items-center">{action}</span>
      )}
    </div>
  );
}

/** A term with the part of it the Learner typed in amber. */
function Matched({ term, sought }: { term: string; sought: string }) {
  const at = matchAt(term, sought);
  if (at < 0) return term;
  return (
    <>
      {term.slice(0, at)}
      <span className="font-semibold text-primary!">{term.slice(at, at + sought.length)}</span>
      {term.slice(at + sought.length)}
    </>
  );
}
