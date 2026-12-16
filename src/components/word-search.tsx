"use client";

import {
  memo,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { BookA, CircleCheck } from "lucide-react";
import type { DictionaryWord } from "@/core";
import { ACCENTS, Ipa } from "@/app/ipa";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { matchAt, useLookUp } from "@/components/use-look-up";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordExample } from "@/components/word-example";
import { cn } from "@/lib/utils";

type WordAction = (
  word: DictionaryWord,
  update: (word: DictionaryWord) => void,
) => ReactNode;

/** How far before the end of the list the next page is asked for. */
const LOAD_AHEAD = "1500px";

/**
 * The Dictionary's search box over a card for each Word that matches what
 * the Learner types, more of them as they scroll: the inside of a command
 * dialog. `action` is the button each card offers for its Word, which Enter
 * presses too, given a way to show the Word changed; it must stay the same
 * function while what it gives does, or every card is drawn again.
 */
export function WordSearch({
  action,
  listClassName,
}: {
  action: WordAction;
  listClassName?: string;
}) {
  const [text, setText] = useState("");
  const { sought, answered, failed, guessed, total, words, hasMore, loadMore, update } =
    useLookUp(text);
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMore || !end.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMore();
      },
      { root: list.current, rootMargin: LOAD_AHEAD },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  // A new text starts at the top of its matches.
  useEffect(() => {
    list.current?.scrollTo({ top: 0 });
  }, [sought]);

  const message = !answered
    ? "Đang tìm…"
    : failed
      ? "Chưa tra được từ. Hãy kiểm tra kết nối mạng rồi thử lại."
      : guessed
        ? `Thư viện chưa có từ “${text.trim()}”. Có phải bạn muốn tìm:`
        : total > 0
          ? `${total.toLocaleString("vi-VN")} kết quả`
          : `Thư viện chưa có từ “${text.trim()}”.`;

  return (
    // The server finds and orders the Words, so cmdk does neither. Its vim
    // keys would take Ctrl K.
    <Command
      shouldFilter={false}
      vimBindings={false}
      label="Tra từ điển"
      className="**:data-[slot=input-group]:h-11!"
    >
      <CommandInput
        value={text}
        onValueChange={setText}
        autoFocus
        placeholder="Tra từ…"
        lang="en"
        autoCapitalize="none"
        className="text-base"
      />
      <p role="status" aria-live="polite" className="sr-only">
        {sought && answered && message}
      </p>
      <CommandList
        ref={list}
        label="Các từ tìm thấy"
        className={cn("scroll-fade overscroll-contain", listClassName)}
      >
        <CommandEmpty className="flex flex-col items-center gap-3 px-6 py-16 text-balance text-muted-foreground">
          <BookA aria-hidden className="size-8 stroke-[1.25]" />
          {sought ? message : "Gõ từ tiếng Anh để tìm kiếm và lưu vào sổ tay."}
        </CommandEmpty>
        {words.length > 0 && (
          <CommandGroup heading={message} className="**:[[cmdk-group-items]]:space-y-2">
            {words.map((word) => (
              <WordCard
                key={word.id}
                word={word}
                sought={sought}
                action={action}
                update={update}
              />
            ))}
          </CommandGroup>
        )}
        {hasMore && <div ref={end} className="h-px" />}
      </CommandList>
    </Command>
  );
}

/** A tag of two letters, as small as the EN and VI of LanguageLines. */
const TAG = "h-4 w-6 px-0 text-[0.625rem] font-semibold tracking-wide text-muted-foreground";

/**
 * For the buttons on a card: what happens in them, and in the menu and
 * dialogs they open, is not the list's. Escape still closes the dialog.
 */
const OWN_EVENTS = {
  onClick: (event: MouseEvent) => event.stopPropagation(),
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key !== "Escape") event.stopPropagation();
  },
};

/**
 * A Word found: how it is written, said, what it means and an example, and
 * what to do with it. Memoized, so a page more leaves the cards before it alone.
 */
const WordCard = memo(function WordCard({
  word,
  sought,
  action,
  update,
}: {
  word: DictionaryWord;
  sought: string;
  action: WordAction;
  update: (word: DictionaryWord) => void;
}) {
  const save = useRef<HTMLSpanElement>(null);
  return (
    <CommandItem
      value={word.id}
      onSelect={() => save.current?.querySelector("button")?.click()}
      // The last is the tick shadcn puts in every item, which a card has no use for.
      className="items-start gap-1 bg-card py-2.5 pr-2 pl-3 ring-1 ring-foreground/10 ring-inset [&>svg:last-child]:hidden"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span lang="en" className="text-base leading-snug font-medium break-words">
            <Matched term={word.term} sought={sought} />
          </span>
          <span className="text-xs text-muted-foreground">
            {partOfSpeechLabel(word.partOfSpeech)}
          </span>
          {word.level && (
            <Badge variant="outline" className={cn(TAG, "self-center")}>
              <span className="sr-only">Trình độ </span>
              {word.level}
            </Badge>
          )}
          {word.personal && (
            <Badge variant="secondary" className="self-center">
              Từ tự thêm
            </Badge>
          )}
          {word.learned && (
            <Badge variant="outline" className="self-center">
              <CircleCheck aria-hidden />
              Đã học
            </Badge>
          )}
        </span>
        <span {...OWN_EVENTS} className="flex flex-wrap items-center gap-x-5 text-muted-foreground empty:hidden">
          {ACCENTS.map(
            ({ accent, label, short }) =>
              (accent === "uk" ? word.ipaUk || word.audioUk : word.ipaUs || word.audioUs) && (
                <span key={accent} className="flex items-center gap-1.5">
                  <Badge variant="outline" aria-hidden className={TAG}>
                    {short}
                  </Badge>
                  <span className="sr-only">{label}</span>
                  <Ipa word={word} accent={accent} />
                  <WordAudioButton word={word} accent={accent} className="size-7" />
                </span>
              ),
          )}
        </span>
        <span className="text-pretty">{word.meaning}</span>
        {word.example && (
          <span lang="en" className="mt-1.5 text-pretty text-muted-foreground">
            <WordExample word={word} />
          </span>
        )}
        {word.exampleTranslation && (
          <span className="text-xs text-pretty text-muted-foreground">
            {word.exampleTranslation}
          </span>
        )}
      </span>
      <span ref={save} {...OWN_EVENTS} className="-mt-1 shrink-0">
        {action(word, update)}
      </span>
    </CommandItem>
  );
});

/** A term with the part of it the Learner typed in amber. */
function Matched({ term, sought }: { term: string; sought: string }) {
  const at = matchAt(term, sought);
  if (at < 0) return term;
  return (
    <>
      {term.slice(0, at)}
      <span className="font-semibold text-primary">{term.slice(at, at + sought.length)}</span>
      {term.slice(at + sought.length)}
    </>
  );
}
