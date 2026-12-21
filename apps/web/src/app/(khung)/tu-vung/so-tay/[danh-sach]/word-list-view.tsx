"use client";

import { useState } from "react";
import { CircleCheck, Search } from "lucide-react";
import { soughtTerm, type Accent, type WordListWord } from "@flumii/core";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { WordMenu } from "@/app/tu-vung/personal-word-controls";
import { Ipa } from "@/app/ipa";
import { Badge } from "@/components/ui/badge";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordExample } from "@/components/word-example";

/** The Words the Learner can narrow the list to. */
const FILTERS = [
  { value: "all", label: "Tất cả", has: () => true },
  { value: "new", label: "Chưa học", has: (word: WordListWord) => !word.learned },
  { value: "learned", label: "Đã học", has: (word: WordListWord) => word.learned },
];

/** The fewest Words worth searching and filtering; fewer are seen at a glance. */
const MIN_WORDS_TO_NARROW = 6;

/**
 * The Words of a Word List, to look through: narrowed by what the Learner
 * types, in the term or the meaning, and by whether they learned it.
 */
export function WordListView({
  listId,
  words,
  accent,
  otherLists,
  holding,
}: {
  listId: string;
  words: WordListWord[];
  accent: Accent;
  /** The Learner's other lists, to add a Word to. */
  otherLists: { id: string; name: string }[];
  /** For each Word, the ids of the Learner's lists that hold it. */
  holding: Record<string, string[]>;
}) {
  const [text, setText] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const sought = soughtTerm(text);
  const narrowed = sought !== "" || filter !== FILTERS[0];
  // Stays while in use, even once Words taken out leave too few.
  const tools = narrowed || words.length >= MIN_WORDS_TO_NARROW;
  const shown = words.filter(
    (word) =>
      filter.has(word) &&
      (word.term.toLowerCase().includes(sought) || word.meaning.toLowerCase().includes(sought)),
  );

  return (
    <section aria-label="Các từ trong danh sách" className="flex flex-col gap-3">
      {tools && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ToggleGroup
            aria-label="Lọc từ"
            spacing={1}
            value={[filter.value]}
            onValueChange={([value]) => {
              // Pressing the one in use again keeps it.
              const next = FILTERS.find((f) => f.value === value);
              if (next) setFilter(next);
            }}
          >
            {FILTERS.map(({ value, label, has }) => (
              <ToggleGroupItem key={value} value={value} className="gap-1.5 px-3">
                {label}
                <span className="text-muted-foreground tabular-nums">
                  {words.filter(has).length}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <InputGroup className="sm:w-64">
            <InputGroupInput
              type="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Tìm trong danh sách"
              aria-label="Tìm trong danh sách"
              autoCapitalize="none"
            />
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
          </InputGroup>
        </div>
      )}
      <p role="status" className="sr-only">
        {narrowed && `${shown.length} từ`}
      </p>
      {shown.length === 0 ? (
        <p className="rounded-2xl bg-card px-5 py-10 text-center text-muted-foreground ring-1 ring-foreground/10">
          {sought ? `Không có từ nào khớp với “${text.trim()}”.` : "Không có từ nào ở mục này."}
        </p>
      ) : (
        <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {shown.map((word) => (
            <WordRow
              key={word.id}
              listId={listId}
              word={word}
              accent={accent}
              otherLists={otherLists}
              holding={holding[word.id] ?? []}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * A Word: how it is written and said on the left, what it means on the
 * right, or below on a phone, so either column can be read down by itself.
 */
function WordRow({
  listId,
  word,
  accent,
  otherLists,
  holding,
}: {
  listId: string;
  word: WordListWord;
  accent: Accent;
  otherLists: { id: string; name: string }[];
  holding: string[];
}) {
  return (
    <li className="flex items-start gap-2 py-2.5 pr-2 pl-2">
      {/* Keeps its width without audio, so the terms stay in line. */}
      <span className="size-9 shrink-0">
        <WordAudioButton word={word} accent={accent} className="text-muted-foreground" />
      </span>
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 py-1.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span lang="en" className="min-w-0 text-base font-semibold break-words">
              {word.term}
            </span>
            <span className="text-xs text-muted-foreground">
              {partOfSpeechLabel(word.partOfSpeech)}
            </span>
            {word.learned && (
              <Badge variant="outline" className="text-primary">
                <CircleCheck aria-hidden />
                Đã học
              </Badge>
            )}
            {word.personal && <Badge variant="secondary">Từ tự thêm</Badge>}
          </p>
          <p className="text-sm text-muted-foreground empty:hidden">
            {(accent === "uk" ? word.ipaUk : word.ipaUs) && <Ipa word={word} accent={accent} />}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-base text-pretty">{word.meaning}</p>
          {word.example && (
            <p lang="en" className="text-sm text-pretty text-muted-foreground">
              <WordExample word={word} />
            </p>
          )}
        </div>
      </div>
      <WordMenu listId={listId} word={word} otherLists={otherLists} holding={holding} />
    </li>
  );
}
