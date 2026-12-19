import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { DictationSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { GrammarRunView } from "./grammar-run-view";

type Props = PageProps<"/ngu-phap/[bai]/lam-bai">;

export const metadata: Metadata = { title: "Bài tập ngữ pháp · Flumii" };

/** A Grammar Lesson's exercises being done, full screen like the other study sessions. */
export default function GrammarRunPage({ params }: Props) {
  return (
    <main
      data-study-session
      className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-2xl"
    >
      <StudyClock />
      <Suspense fallback={<DictationSkeleton />}>
        <Run params={params} />
      </Suspense>
    </main>
  );
}

async function Run({ params }: { params: Props["params"] }) {
  const [{ learner }, { bai }] = await Promise.all([requireLearner(), params]);
  const lesson = await core.grammarLesson(bai);
  if (!lesson) notFound();
  // Picks up the run not completed, or begins one: the first, or a new one to do the lesson again.
  const run = await core.startGrammarRun(learner.id, bai);
  if (!run) notFound();

  return (
    <FreshOnVisit>
      <GrammarRunView
        // A run done again is a new one, begun with nothing answered.
        key={run.runId}
        run={run}
        lesson={{ slug: lesson.slug, title: lesson.title }}
      />
    </FreshOnVisit>
  );
}
