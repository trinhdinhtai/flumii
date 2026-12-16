"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import type { DictionaryWord } from "@/core";
import { Ipa } from "@/app/ipa";
import { partOfSpeechLabel, wordListPath } from "@/app/tu-vung-labels";
import { SaveToListButton, SaveWordMenu } from "@/app/tu-vung/word-list-controls";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordExample } from "@/components/word-example";
import type { Notebook } from "./api/tu-dien/so-tay/route";

/**
 * The entry of a Word in the Dictionary: all there is to read, then a bar to
 * save it. Parts the Word does not have are left out. The IPA, audio and bar
 * wait for the Learner's `notebook`.
 */
export function DictionaryEntry({
  word,
  notebook,
  onSaved,
  onLeave,
}: {
  word: DictionaryWord;
  notebook: Notebook | null;
  /** Brings the Word and the notebook up to date after a save. */
  onSaved: () => Promise<void>;
  /** Called when the Learner follows a link to another page. */
  onLeave: () => void;
}) {
  const ipa = notebook && (notebook.accent === "uk" ? word.ipaUk : word.ipaUs);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <article className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-5 lg:px-6">
        <header className="flex flex-col gap-1.5">
          <h3 lang="en" className="text-2xl font-semibold tracking-tight text-balance break-words">
            {word.term}
          </h3>
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-muted-foreground">{partOfSpeechLabel(word.partOfSpeech)}</span>
            {notebook ? (
              <span className="flex items-center gap-1 text-base text-muted-foreground empty:hidden">
                {ipa && <Ipa word={word} accent={notebook.accent} />}
                <WordAudioButton word={word} accent={notebook.accent} />
              </span>
            ) : (
              (word.ipaUk || word.ipaUs) && <Skeleton className="h-5 w-24" />
            )}
            {word.personal && <Badge variant="secondary">Từ tự thêm</Badge>}
            <Badge variant="outline">
              {word.learned && <CircleCheck aria-hidden />}
              {word.learned ? "Đã học" : "Chưa học"}
            </Badge>
          </div>
        </header>
        <p className="text-lg font-medium text-pretty">{word.meaning}</p>
        <Part
          name="Định nghĩa"
          english={word.definition}
          vietnamese={word.definitionTranslation}
        />
        <Part
          name="Ví dụ"
          english={word.example && <WordExample word={word} />}
          vietnamese={word.exampleTranslation}
        />
      </article>
      <footer className="flex min-h-24 shrink-0 flex-col justify-center gap-2 border-t bg-muted/50 px-5 py-3 lg:px-6">
        {notebook ? (
          <SaveBar word={word} lists={notebook.lists} onSaved={onSaved} onLeave={onLeave} />
        ) : (
          <Skeleton className="h-8 w-40" />
        )}
      </footer>
    </div>
  );
}

/** A part of the entry in English over its Vietnamese; nothing when the Word has neither. */
function Part({
  name,
  english,
  vietnamese,
}: {
  name: string;
  english: ReactNode;
  vietnamese: string;
}) {
  if (!english && !vietnamese) return null;
  return (
    <section className="flex flex-col gap-1">
      <h4 className="text-xs font-medium text-muted-foreground">{name}</h4>
      {english && (
        <p lang="en" className="text-base text-pretty">
          {english}
        </p>
      )}
      {vietnamese && <p className="text-pretty text-muted-foreground">{vietnamese}</p>}
    </section>
  );
}

/** Saves the Word to "Đã lưu" or any other list, and says which hold it. */
function SaveBar({
  word,
  lists,
  onSaved,
  onLeave,
}: {
  word: DictionaryWord;
  lists: Notebook["lists"];
  onSaved: () => Promise<void>;
  onLeave: () => void;
}) {
  const [savedList] = lists;
  const holding = lists.filter((list) => word.listIds.includes(list.id));
  return (
    <>
      <div className="flex items-start gap-1">
        <SaveToListButton
          key={word.id}
          word={word}
          list={savedList}
          saved={word.listIds.includes(savedList.id)}
          onSaved={onSaved}
        />
        <SaveWordMenu
          key={`menu ${word.id}`}
          word={word}
          lists={lists}
          holding={word.listIds}
          onSaved={onSaved}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {holding.length === 0 ? (
          "Chưa có trong danh sách nào của bạn"
        ) : (
          <>
            Có trong{" "}
            {holding.map((list, i) => (
              <span key={list.id}>
                {i > 0 && ", "}
                <Link
                  href={wordListPath(list)}
                  onClick={onLeave}
                  className="text-foreground underline underline-offset-4"
                >
                  {list.name}
                </Link>
              </span>
            ))}
          </>
        )}
      </p>
    </>
  );
}
