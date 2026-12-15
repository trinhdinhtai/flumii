import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SAVED_LIST_SLUG, wordListPath, wordListPracticePath } from "@/app/tu-vung-labels";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { PageSkeleton } from "@/components/loading";
import { lessonMode } from "@/lib/lesson";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { PracticeView } from "@/components/practice-view";
import { StudyClock } from "@/components/study-clock";

type Props = PageProps<"/tu-vung/so-tay/[danh-sach]/luyen-lai">;

export const metadata: Metadata = { title: "Luyện lại · Danh sách từ · Flumii" };

/**
 * Luyện lại on one of the Learner's Word Lists, full screen like a Deck's:
 * the deep rounds, or Lật thẻ only with ?mode=nhanh. Changes no Card.
 */
export default function WordListPracticePage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-3xl">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Practice params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Practice({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { learner } = await requireLearner();
  const mode = lessonMode((await searchParams).mode);
  const segment = (await params)["danh-sach"];
  const list = await wordListOf(learner.id, segment);
  if (!list) notFound();
  if (list.saved && segment !== SAVED_LIST_SLUG) redirect(wordListPracticePath(list));
  const words = await core.wordListPracticeWords(learner.id, list.id);
  if (!words) notFound();

  return (
    <FreshOnVisit>
      <PracticeView
        key={mode}
        mode={mode}
        source="list"
        deckName={list.name}
        backHref={wordListPath(list)}
        words={words}
        pool={list.words}
        accent={learner.accent}
      />
    </FreshOnVisit>
  );
}
