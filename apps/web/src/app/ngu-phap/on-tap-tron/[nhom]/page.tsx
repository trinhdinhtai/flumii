import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { DictationSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { MixedGrammarRunView } from "./mixed-grammar-run-view";

type Props = PageProps<"/ngu-phap/on-tap-tron/[nhom]">;

export const metadata: Metadata = { title: "Ôn tập trộn · Flumii" };

/** A Mixed Grammar Run, full screen like a Grammar Run. */
export default function MixedGrammarRunPage({ params }: Props) {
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
  const [{ learner }, { nhom }] = await Promise.all([requireLearner(), params]);
  // Picks up the run not completed, or begins one.
  const run = await core.startMixedGrammarRun(learner.id, nhom);
  if (!run) notFound();

  return (
    <FreshOnVisit>
      {/* A run done again is a new one, begun with nothing answered. */}
      <MixedGrammarRunView key={run.runId} run={run} />
    </FreshOnVisit>
  );
}
