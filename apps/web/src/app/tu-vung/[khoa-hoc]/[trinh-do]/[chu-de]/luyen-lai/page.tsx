import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { bandPath } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { PageSkeleton } from "@/components/loading";
import { lessonMode } from "@/lib/lesson";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { PracticeView } from "@/components/practice-view";
import { StudyClock } from "@/components/study-clock";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]/luyen-lai">;

async function deckOf(params: Props["params"]) {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  return deckAt(course, level, topic);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await deckOf(params);
  return { title: `Luyện lại · ${found?.deck.topic.name ?? "Bộ từ"} · Flumii` };
}

/**
 * Luyện lại on a Curated Deck, full screen like Học từ mới: the deep
 * rounds, or Lật thẻ only with ?mode=nhanh. Changes no Card.
 */
export default function PracticePage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-3xl">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Practice params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Practice({
  params,
  searchParams,
}: Pick<Props, "params" | "searchParams">) {
  const { learner } = await requireLearner();
  const mode = lessonMode((await searchParams).mode);
  const found = await deckOf(params);
  if (!found) notFound();
  const { deck } = found;
  const words = await core.practiceWords(learner.id, deck.slug);
  if (!words) notFound();

  return (
    <FreshOnVisit>
      <PracticeView
        key={mode}
        mode={mode}
        source="deck"
        deckName={deck.topic.name}
        backHref={bandPath(deck.course.slug, deck.level)}
        words={words}
        pool={deck.words}
        accent={learner.accent}
      />
    </FreshOnVisit>
  );
}
