import type { Metadata } from "next";
import { Suspense } from "react";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { DictationSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { GrammarReviewView } from "./grammar-review-view";

export const metadata: Metadata = { title: "Ôn câu sai · Flumii" };

/** Grammar Review: the Grammar Exercises answered wrong and due again, full screen like a Grammar Run. */
export default function GrammarReviewPage() {
  return (
    <main
      data-study-session
      className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-2xl"
    >
      <StudyClock />
      <Suspense fallback={<DictationSkeleton />}>
        <Review />
      </Suspense>
    </main>
  );
}

async function Review() {
  const { learner } = await requireLearner();
  const review = await core.startGrammarReview(learner.id);
  return (
    <FreshOnVisit>
      <GrammarReviewView review={review} />
    </FreshOnVisit>
  );
}
