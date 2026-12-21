import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { isWritingLevel, isWritingTopic, type WritingTopicKey } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { RANDOM_SENTENCE_COUNT, RANDOM_SENTENCES, WRITING_TOPIC_NAMES } from "../../labels";
import { SentenceRun } from "./sentence-run";

export const metadata: Metadata = { title: "Dịch câu · Flumii" };

export default function SentenceRunPage(props: PageProps<"/hoc/luyen-viet/dich-cau/[chu-de]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-6 sm:px-6">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Run {...props} />
      </Suspense>
    </main>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Run({ params, searchParams }: PageProps<"/hoc/luyen-viet/dich-cau/[chu-de]">) {
  const [{ "chu-de": topic }, query, { learner }] = await Promise.all([
    params,
    searchParams,
    requireLearner(),
  ]);
  const random = topic === RANDOM_SENTENCES;
  if (!random && !isWritingTopic(topic)) notFound();
  const levelParam = first(query["trinh-do"]);
  const level = isWritingLevel(levelParam) ? levelParam : undefined;
  const sentences = random
    ? await core.randomWritingSentences(learner.id, { count: RANDOM_SENTENCE_COUNT, level })
    : await core.writingSentences(learner.id, { topic: topic as WritingTopicKey, level });
  if (sentences.length === 0) notFound();

  // Opens on the sentence asked for, else the first not yet written.
  const asked = sentences.findIndex((sentence) => sentence.id === first(query["cau"]));
  const unwritten = sentences.findIndex((sentence) => !sentence.draft.trim());
  const start = asked >= 0 ? asked : Math.max(unwritten, 0);

  return (
    <SentenceRun
      topic={random ? null : (topic as WritingTopicKey)}
      title={random ? (level ? `Ngẫu nhiên ${level}` : "Ngẫu nhiên") : WRITING_TOPIC_NAMES[topic as WritingTopicKey]}
      level={level}
      sentences={sentences}
      start={start}
    />
  );
}
