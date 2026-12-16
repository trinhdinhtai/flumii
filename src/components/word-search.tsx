"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck, Search, X } from "lucide-react";
import type { Accent, DictionaryWord } from "@/core";
import { Ipa } from "@/app/ipa";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { Badge } from "@/components/ui/badge";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { matchAt, useLookUp } from "@/components/use-look-up";
import { WordAudioButton } from "@/components/word-audio-button";

/** How far before the end of the list the next page is asked for. */
const LOAD_AHEAD = "400px";

/**
 * The Dictionary's search box over a card for each Word that matches what
 * the Learner types, more of them as they scroll. It fills the height it is
 * given. `action` is what each card offers to do with its Word, given a way
 * to show the Word changed.
 */
export function WordSearch({
  accent,
  action,
}: {
  /** The accent of the IPA and audio, left out until it is known. */
  accent?: Accent;
  action: (word: DictionaryWord, update: (word: DictionaryWord) => void) => ReactNode;
}) {
  const [text, setText] = useState("");
  const { sought, answered, failed, guessed, total, words, hasMore, loadMore, update } =
    useLookUp(text);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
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

  return (
    <>
      <div className="shrink-0 px-4 pb-4 lg:px-5">
        <InputGroup className="h-11">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            ref={input}
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoFocus
            placeholder="Ví dụ: meeting"
            aria-label="Tra từ tiếng Anh"
            lang="en"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="text-base md:text-base"
          />
          {text !== "" && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                aria-label="Xoá chữ đã gõ"
                onClick={() => {
                  setText("");
                  input.current?.focus();
                }}
              >
                <X aria-hidden />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        {!sought && (
          <p className="pt-3 text-muted-foreground">
            Gõ từ tiếng Anh để tìm kiếm và lưu vào sổ tay.
          </p>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {sought && answered && message}
      </p>
      {sought && (
        <div className="flex min-h-0 flex-auto flex-col border-t bg-background">
          {/* Read out by the status above. */}
          <p
            aria-hidden
            className={
              words.length > 0
                ? "shrink-0 px-4 pt-3 pb-2 text-xs font-medium text-muted-foreground tabular-nums lg:px-5"
                : "p-8 text-center text-balance text-muted-foreground"
            }
          >
            {words.length > 0 && !answered ? "Đang tìm…" : message}
          </p>
          {words.length > 0 && (
            // The viewport takes its height as a flex item: a percentage has
            // nothing to go by here, where only the most it may be is set.
            <ScrollArea className="flex min-h-0 flex-auto flex-col *:data-[slot=scroll-area-viewport]:h-auto *:data-[slot=scroll-area-viewport]:min-h-0 *:data-[slot=scroll-area-viewport]:flex-auto *:data-[slot=scroll-area-viewport]:scroll-fade *:data-[slot=scroll-area-viewport]:overscroll-contain">
              <ul
                ref={list}
                aria-label="Các từ tìm thấy"
                className="flex flex-col gap-2 px-4 pt-px pb-4 lg:px-5"
              >
                {words.map((word) => (
                  <WordCard
                    key={word.id}
                    word={word}
                    sought={sought}
                    accent={accent}
                    action={action(word, update)}
                  />
                ))}
              </ul>
              {hasMore && (
                <div ref={end} className="-mt-2 px-4 pb-4 lg:px-5">
                  <Skeleton className="h-17 rounded-xl" />
                </div>
              )}
            </ScrollArea>
          )}
        </div>
      )}
    </>
  );
}

/** The part of the ScrollArea around `element` that scrolls. */
function viewportOf(element: HTMLElement | null) {
  return element?.closest("[data-slot=scroll-area-viewport]") ?? null;
}

/** A Word found: how it is written, said and what it means, and what to do with it. */
function WordCard({
  word,
  sought,
  accent,
  action,
}: {
  word: DictionaryWord;
  sought: string;
  accent?: Accent;
  action: ReactNode;
}) {
  return (
    <li className="flex items-center gap-1 rounded-xl bg-card py-2.5 pr-2 pl-3.5 ring-1 ring-foreground/10">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span lang="en" className="text-base leading-snug font-medium break-words">
            <Matched term={word.term} sought={sought} />
          </span>
          <span className="text-xs text-muted-foreground">
            {partOfSpeechLabel(word.partOfSpeech)}
          </span>
          {accent && (
            <span className="text-muted-foreground">
              <Ipa word={word} accent={accent} />
            </span>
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
        </div>
        <p className="text-pretty text-muted-foreground">{word.meaning}</p>
      </div>
      {accent && (
        <WordAudioButton word={word} accent={accent} className="text-muted-foreground" />
      )}
      {action}
    </li>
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
