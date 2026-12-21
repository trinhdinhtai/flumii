import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OVERLOAD_DUE_COUNT } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SAVED_LIST_SLUG, wordListLearnPath, wordListPath } from "@/app/tu-vung-labels";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { LearnSessionSkeleton } from "@/components/loading";
import { lessonMode } from "@/lib/lesson";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { LearnSessionView } from "@/components/learn-session-view";
import { StudyClock } from "@/components/study-clock";

type Props = PageProps<"/tu-vung/so-tay/[danh-sach]/hoc">;

export const metadata: Metadata = { title: "Học từ mới · Danh sách từ · Flumii" };

/**
 * A Learn Session on one of the Learner's Word Lists, full screen like a
 * Deck's: Ghi nhớ sâu, or Học nhanh với Flashcard with ?mode=nhanh.
 */
export default function WordListLearnPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-3xl">
      <StudyClock />
      <Suspense fallback={<LearnSessionSkeleton />}>
        <Learn params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Learn({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { learner } = await requireLearner();
  const mode = lessonMode((await searchParams).mode);
  const segment = (await params)["danh-sach"];
  const list = await wordListOf(learner.id, segment);
  if (!list) notFound();
  if (list.saved && segment !== SAVED_LIST_SLUG) redirect(wordListLearnPath(list));
  const session = await core.wordListLearnSession(learner.id, list.id);
  if (!session) notFound();
  const [lists, holding] = await Promise.all([
    core.wordLists(learner.id),
    core.listsHoldingWords(learner.id, session.words.map((w) => w.id)),
  ]);

  return (
    <FreshOnVisit>
      <LearnSessionView
        key={mode}
        mode={mode}
        source="list"
        deckName={list.name}
        backHref={wordListPath(list)}
        words={session.words}
        pool={list.words}
        newWordsLeftToday={session.newWordsLeftToday}
        overloaded={session.dueCount > OVERLOAD_DUE_COUNT}
        accent={learner.accent}
        lists={lists.map(({ id, name }) => ({ id, name }))}
        holding={holding}
      />
    </FreshOnVisit>
  );
}
