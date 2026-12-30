import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { DictationSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { PlacementTestView } from "./placement-test-view";

type Props = PageProps<"/ngu-phap/kiem-tra-dau-vao/[chang]">;

export const metadata: Metadata = { title: "Kiểm tra đầu vào · Flumii" };

/** A Placement Test, full screen like a Grammar Run. */
export default function PlacementTestPage({ params }: Props) {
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
  const [{ learner }, { chang }] = await Promise.all([requireLearner(), params]);
  // Picks up the test not completed, or begins one.
  const run = await core.startPlacementTest(learner.id, chang.toUpperCase());
  if (!run) notFound();

  return (
    <FreshOnVisit>
      {/* A test done again is a new one, begun with nothing answered. */}
      <PlacementTestView key={run.runId} run={run} />
    </FreshOnVisit>
  );
}
