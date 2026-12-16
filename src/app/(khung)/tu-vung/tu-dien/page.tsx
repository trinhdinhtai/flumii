import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheck } from "lucide-react";
import { soughtTerm, type Accent, type DictionaryWord, type WordListSummary } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { partOfSpeechLabel, wordListPath } from "@/app/tu-vung-labels";
import { SaveToListButton, SaveWordMenu } from "@/app/tu-vung/word-list-controls";
import { Ipa } from "@/app/ipa";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordDefinition } from "@/components/word-definition";
import { ExampleBox } from "@/components/word-example";
import { DictionarySearch } from "./dictionary-search";

type Props = PageProps<"/tu-vung/tu-dien">;

export const metadata: Metadata = { title: "Từ điển · Flumii" };

/** The Dictionary: look up a Word of the library or one's own, and save it. */
export default function DictionaryPage({ searchParams }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Từ điển</h1>
        <p className="text-muted-foreground">
          Tra một từ tiếng Anh trong thư viện và trong các từ bạn tự thêm, rồi lưu
          vào sổ tay để học sau.
        </p>
      </header>
      <Suspense fallback={<Skeleton className="h-11 w-full rounded-lg" />}>
        <DictionarySearch />
      </Suspense>
      <Suspense fallback={null}>
        <ChosenWord searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** The Word the address names by its term, `tu`, and part of speech, `loai`. */
async function ChosenWord({ searchParams }: Pick<Props, "searchParams">) {
  const { learner } = await requireLearner();
  const { tu, loai } = await searchParams;
  if (typeof tu !== "string" || typeof loai !== "string") return null;

  const [found, lists] = await Promise.all([
    core.lookUpWords(learner.id, tu),
    core.wordLists(learner.id),
  ]);
  // Two at most: the library may have got a Word the Learner added before.
  const words = found.filter(
    (word) => word.term.toLowerCase() === soughtTerm(tu) && word.partOfSpeech === loai,
  );
  if (words.length === 0) {
    return (
      <p className="text-muted-foreground">
        Thư viện chưa có từ “{tu}” ({partOfSpeechLabel(loai)}).
      </p>
    );
  }
  return words.map((word) => (
    <WordCard key={word.id} word={word} accent={learner.accent} lists={lists} />
  ));
}

/** All there is to a Word, to read and to save; parts it does not have are left out. */
function WordCard({
  word,
  accent,
  lists,
}: {
  word: DictionaryWord;
  accent: Accent;
  lists: WordListSummary[];
}) {
  const [savedList] = lists;
  const holding = lists.filter((list) => word.listIds.includes(list.id));
  const ipa = accent === "uk" ? word.ipaUk : word.ipaUs;

  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="flex flex-wrap items-baseline gap-x-2">
            <span lang="en" className="text-xl font-semibold break-words">
              {word.term}
            </span>
            <span className="text-sm font-normal text-muted-foreground italic">
              {partOfSpeechLabel(word.partOfSpeech)}
            </span>
          </h2>
          <div className="flex items-center gap-1 text-muted-foreground empty:hidden">
            {ipa && <Ipa word={word} accent={accent} />}
            <WordAudioButton word={word} accent={accent} />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {word.personal && <Badge variant="secondary">Từ tự thêm</Badge>}
          <Badge variant="outline" className={word.learned ? "text-primary" : undefined}>
            {word.learned && <CircleCheck aria-hidden />}
            {word.learned ? "Đã học" : "Chưa học"}
          </Badge>
        </div>
      </header>
      <p className="text-lg">{word.meaning}</p>
      <WordDefinition word={word} />
      <ExampleBox word={word} />
      <footer className="flex flex-col gap-3 border-t pt-4">
        <div className="flex items-start gap-1">
          <SaveToListButton word={word} list={savedList} saved={word.listIds.includes(savedList.id)} />
          <SaveWordMenu word={word} lists={lists} holding={word.listIds} />
        </div>
        <p className="text-sm text-muted-foreground">
          {holding.length === 0 ? (
            "Từ này chưa nằm trong danh sách nào của bạn."
          ) : (
            <>
              Đang nằm trong:{" "}
              {holding.map((list, i) => (
                <span key={list.id}>
                  {i > 0 && ", "}
                  <Link
                    href={wordListPath(list)}
                    className="text-foreground underline underline-offset-4"
                  >
                    {list.name}
                  </Link>
                </span>
              ))}
            </>
          )}
        </p>
      </footer>
    </article>
  );
}
