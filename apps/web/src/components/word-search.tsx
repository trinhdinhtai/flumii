"use client";

import {
  memo,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { BookA, PenLine, Sparkles, Volume2 } from "lucide-react";
import { MAX_DRAFTED_TERM_LENGTH, type DictionaryWord } from "@flumii/core";
import { ACCENTS } from "@/app/ipa";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { FadeScrollArea, viewportOf } from "@/components/fade-scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { matchAt, useLookUp } from "@/components/use-look-up";
import { playAudio } from "@/components/word-audio-button";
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
 *
 * With `onAddWord`, the Learner who does not find what they need can write
 * the term as their own Word, or with `canDraft` have AI draft it.
 */
export function WordSearch({
  action,
  listClassName,
  onAddWord,
  canDraft = false,
}: {
  action: WordAction;
  listClassName?: string;
  onAddWord?: (term: string, draft: boolean) => void;
  canDraft?: boolean;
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
      { root: viewportOf(end.current), rootMargin: LOAD_AHEAD },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  // A new text starts at the top of its matches.
  useEffect(() => {
    viewportOf(list.current)?.scrollTo({ top: 0 });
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

  // Not while a look-up is on its way or failed, nor for a term too long to draft.
  const offer =
    onAddWord && sought && answered && !failed && text.trim().length <= MAX_DRAFTED_TERM_LENGTH
      ? onAddWord
      : undefined;

  return (
    // The server finds and orders the Words, so cmdk does neither. Its vim
    // keys would take Ctrl K.
    <Command
      shouldFilter={false}
      vimBindings={false}
      disablePointerSelection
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
      {/* Scrolls in place of the list, whose own scroll bar shadcn hides. */}
      <FadeScrollArea className={listClassName}>
        <CommandList
          ref={list}
          label="Các từ tìm thấy"
          className="max-h-none overflow-visible"
        >
          <CommandEmpty className="flex flex-col items-center gap-3 px-6 py-16 text-balance text-muted-foreground">
            <BookA aria-hidden className="size-8 stroke-[1.25]" />
            {sought ? message : "Gõ từ tiếng Anh để tìm kiếm và lưu vào sổ tay."}
            {offer && <AddWordOffer term={text.trim()} canDraft={canDraft} onAddWord={offer} />}
          </CommandEmpty>
          {words.length > 0 && (
            <CommandGroup heading={message} className="lg:pr-3 **:[[cmdk-group-items]]:space-y-2">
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
          {offer && words.length > 0 && !hasMore && (
            <div className="flex flex-col items-center gap-3 px-6 pt-4 pb-6 text-sm text-balance text-muted-foreground">
              Không thấy từ hay nghĩa bạn cần?
              <AddWordOffer term={text.trim()} canDraft={canDraft} onAddWord={offer} />
            </div>
          )}
        </CommandList>
      </FadeScrollArea>
    </Command>
  );
}

/**
 * What a card says of its Word beside the term: a filled, square tag, apart
 * from the outlined pills to press. Its fill shows on a chosen card too.
 */
const TAG =
  "h-4.5 rounded-[5px] bg-foreground/10 px-1.5 text-[0.6875rem] leading-none font-medium text-foreground/80";

/**
 * For the buttons on a card: the keys pressed in them, and in the menu and
 * dialogs they open, are not the list's. Escape still closes the dialog.
 */
function keepKeys(event: KeyboardEvent) {
  if (event.key !== "Escape") event.stopPropagation();
}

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
      // Not a button: it does not light up, and only the arrow keys mark it.
      // The last is the tick shadcn puts in every item, of no use here.
      className="bg-card p-0 ring-1 ring-foreground/10 ring-inset data-selected:bg-card data-selected:ring-foreground/30 [&>svg:last-child]:hidden"
    >
      {/* A click goes no further than this, so it does not choose the item. */}
      <span
        onClick={(event) => event.stopPropagation()}
        className="flex min-w-0 flex-1 cursor-auto flex-col p-3 pl-4 select-text"
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            <span lang="en" className="text-lg leading-tight font-semibold break-words">
              <Matched term={word.term} sought={sought} />
            </span>
            <span className="text-xs text-muted-foreground">
              {partOfSpeechLabel(word.partOfSpeech)}
            </span>
            {word.level && (
              <Badge variant="secondary" className={TAG}>
                <span className="sr-only">Trình độ </span>
                {word.level}
              </Badge>
            )}
            {word.learned && (
              <Badge variant="secondary" className={TAG}>
                Đã học
              </Badge>
            )}
            {word.personal && (
              <Badge variant="secondary" className={TAG}>
                Từ tự thêm
              </Badge>
            )}
          </span>
          {/* Beside the term where there is room, else on a line of its own. */}
          <span
            onKeyDown={keepKeys}
            className="flex flex-wrap gap-1.5 empty:hidden max-sm:order-last max-sm:basis-full"
          >
            {ACCENTS.map((accent) => (
              <Pronunciation key={accent.accent} word={word} {...accent} />
            ))}
          </span>
          <span ref={save} onKeyDown={keepKeys} className="-mr-1 shrink-0">
            {action(word, update)}
          </span>
        </span>
        <span className="mt-1 text-base text-pretty max-sm:mt-2">{word.meaning}</span>
        {(word.example || word.exampleTranslation) && (
          <span className="mt-2 flex flex-col gap-0.5 text-muted-foreground">
            {word.example && (
              <span lang="en" className="text-pretty">
                <WordExample word={word} />
              </span>
            )}
            {word.exampleTranslation && (
              <span className="text-xs text-pretty">{word.exampleTranslation}</span>
            )}
          </span>
        )}
      </span>
    </CommandItem>
  );
});

/**
 * How a Word is said in one accent: its IPA on a button that plays it, or by
 * itself without audio. Nothing when the Word has neither.
 */
function Pronunciation({
  word,
  accent,
  label,
  short,
}: { word: DictionaryWord } & (typeof ACCENTS)[number]) {
  const ipa = accent === "uk" ? word.ipaUk : word.ipaUs;
  const url = accent === "uk" ? word.audioUk : word.audioUs;
  if (!ipa && !url) return null;
  const content = (
    <>
      <span aria-hidden className="text-[0.6875rem] font-semibold">
        {short}
      </span>
      <span className="sr-only">{url ? `Nghe giọng ${label}` : label}</span>
      {ipa && (
        <span lang="en" className="text-[0.8125rem] font-normal">
          {ipa}
        </span>
      )}
    </>
  );
  const shape = "h-7 gap-1.5 rounded-full px-2.5 leading-none text-muted-foreground";
  if (!url) return <span className={cn("inline-flex items-center", shape)}>{content}</span>;
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => playAudio(url)}
      className={cn(shape, "bg-transparent hover:text-foreground")}
    >
      {content}
      <Volume2 aria-hidden className="size-3.5" />
    </Button>
  );
}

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

/** The ways to add `term` the Dictionary does not have: drafted by AI, or written by hand. */
function AddWordOffer({
  term,
  canDraft,
  onAddWord,
}: {
  term: string;
  canDraft: boolean;
  onAddWord: (term: string, draft: boolean) => void;
}) {
  return (
    // The full width: one above the other, or side by side where there is room.
    <span onKeyDown={keepKeys} className="flex w-full flex-col gap-2 sm:flex-row sm:*:min-w-0 sm:*:flex-1">
      {canDraft && (
        <Button size="lg" onClick={() => onAddWord(term, true)}>
          <Sparkles aria-hidden />
          {/* One piece of text, or the button's gap splits it around the term. */}
          <span className="truncate">
            Soạn “<span lang="en">{term}</span>” bằng AI
          </span>
        </Button>
      )}
      <Button size="lg" variant="outline" onClick={() => onAddWord(term, false)}>
        <PenLine aria-hidden />
        Tự viết từ này
      </Button>
    </span>
  );
}
