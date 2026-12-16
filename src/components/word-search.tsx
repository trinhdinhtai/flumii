"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { soughtTerm, type DictionaryWord } from "@/core";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { Badge } from "@/components/ui/badge";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { cn } from "@/lib/utils";
import { InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";

/** How long after the last keystroke the look-up runs. */
const DEBOUNCE_MS = 250;

/** What the Dictionary has for `sought`; no `words` when it could not be asked. */
type Answer = { sought: string; words?: DictionaryWord[] };

/**
 * Looks up `sought` once it has stayed the same for DEBOUNCE_MS, unless it
 * is blank. Gives the latest answer, which may still be that of an earlier
 * text; one that arrives after the text changed is dropped.
 */
function useLookUp(sought: string): Answer | null {
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!sought) return;
    const asked = new AbortController();
    const timer = setTimeout(async () => {
      let words: DictionaryWord[] | undefined;
      try {
        const response = await fetch(`/api/tu-dien?tu=${encodeURIComponent(sought)}`, {
          signal: asked.signal,
        });
        if (response.ok) words = await response.json();
      } catch {
        // Offline, or no longer wanted: told apart just below.
      }
      if (!asked.signal.aborted) setAnswer({ sought, words });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      asked.abort();
    };
  }, [sought]);

  return answer;
}

/**
 * Where `term` has `sought`, at the start of one of its words as the core
 * matches it, or -1.
 */
function matchAt(term: string, sought: string) {
  return ` ${term.toLowerCase()}`.indexOf(` ${sought}`);
}

/** A term with the part of it the Learner typed in amber. */
function Matched({ term, sought }: { term: string; sought: string }) {
  const at = matchAt(term, sought);
  if (at < 0) return term;
  return (
    <>
      {term.slice(0, at)}
      <span className="text-primary!">{term.slice(at, at + sought.length)}</span>
      {term.slice(at + sought.length)}
    </>
  );
}

/**
 * The Dictionary's search box: the Words that match what the Learner types
 * drop down under it, to choose one by keyboard or touch. The text is the
 * caller's, and so is what choosing a Word does.
 */
export function WordSearch({
  text,
  onTextChange,
  chosen,
  onChoose,
  id,
  placeholder = "Gõ một từ tiếng Anh",
  hint,
  className,
  listClassName,
}: {
  text: string;
  onTextChange: (text: string) => void;
  /** Whether `text` is a Word chosen already, so its matches stay closed. */
  chosen: boolean;
  onChoose: (word: DictionaryWord) => void;
  id?: string;
  placeholder?: string;
  /** Shown at the end of the box while it is empty, such as its shortcut. */
  hint?: ReactNode;
  className?: string;
  /** For a list wider than the box. */
  listClassName?: string;
}) {
  // Set once the Learner opens or closes the list themselves. It holds for
  // what the box shows then, not for what Back brings.
  const [opened, setOpened] = useState<{ showing: string; open: boolean } | null>(null);
  const showing = `${chosen} ${text}`;
  // The list is as wide as the whole box, not just its text.
  const box = useComboboxAnchor();
  const sought = soughtTerm(text);
  const open = sought !== "" && (opened?.showing === showing ? opened.open : !chosen);
  const answer = useLookUp(open ? sought : "");

  const answered = answer?.sought === sought;
  // Until the answer comes, those of the last one that still match stay.
  const words = (answer?.words ?? []).filter(
    (word) => answered || matchAt(word.term, sought) >= 0,
  );
  const message = !answered
    ? "Đang tìm…"
    : !answer.words
      ? "Chưa tra được từ. Hãy kiểm tra kết nối mạng rồi thử lại."
      : `Thư viện chưa có từ “${text.trim()}”.`;

  return (
    <Combobox
      items={words}
      filter={null}
      autoHighlight
      value={null}
      onValueChange={(word: DictionaryWord | null, details) => {
        if (!word) return;
        // Enter on the matches of an earlier text would choose the wrong one.
        if (!answered && details.event.type === "keydown") {
          details.cancel();
          return;
        }
        setOpened(null);
        onChoose(word);
      }}
      itemToStringLabel={(word: DictionaryWord) => word.term}
      inputValue={text}
      onInputValueChange={(value, { reason }) => {
        // The combobox also empties its box when the list closes; the text stays.
        if (reason !== "input-change") return;
        setOpened(null);
        onTextChange(value);
      }}
      open={open}
      onOpenChange={(next, details) => {
        // Enter with nothing to choose: the search, or its message, stays.
        if (details.reason === "none") details.cancel();
        else if (details.reason !== "item-press" && details.reason !== "input-change") {
          setOpened({ showing, open: next });
        }
      }}
    >
      <div ref={box}>
        <ComboboxInput
          showTrigger={false}
          id={id}
          placeholder={placeholder}
          aria-label="Tra từ tiếng Anh"
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={className}
        >
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          {text === "" && hint && <InputGroupAddon align="inline-end">{hint}</InputGroupAddon>}
          {text !== "" && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                aria-label="Xoá chữ đã gõ"
                onClick={() => {
                  setOpened(null);
                  onTextChange("");
                  box.current?.querySelector("input")?.focus();
                }}
              >
                <X aria-hidden />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </ComboboxInput>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {open && answered && (words.length > 0 ? `${words.length} kết quả` : message)}
      </p>
      <ComboboxContent
        anchor={box}
        align="end"
        className={cn("rounded-xl shadow-lg", listClassName)}
      >
        {words.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{message}</p>
        )}
        {/* Tall enough for every match, unless the screen is not. */}
        <ComboboxList
          aria-label="Các từ tìm thấy"
          className="max-h-[min(--spacing(120),var(--available-height))] p-1.5 @container"
        >
          {(word: DictionaryWord) => (
            <ComboboxItem
              key={word.id}
              value={word}
              className="gap-3 rounded-lg px-3 py-2"
            >
              {/* The meanings line up in a column of their own, or go under the term in a narrow list. */}
              <span className="grid min-w-0 flex-1 gap-x-4 @lg:grid-cols-[--spacing(60)_minmax(0,1fr)] @lg:items-baseline">
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                  <span lang="en" className="text-base font-medium break-words">
                    <Matched term={word.term} sought={sought} />
                  </span>
                  <span className="text-xs text-muted-foreground italic">
                    {partOfSpeechLabel(word.partOfSpeech)}
                  </span>
                </span>
                <span className="truncate text-muted-foreground">{word.meaning}</span>
              </span>
              {word.personal && <Badge variant="secondary">Từ tự thêm</Badge>}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
