import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, PenLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isWritingLevel,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingPromptToWrite,
  type WritingTypeKey,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  WRITING_STATUS_LABELS,
  WRITING_TOPIC_NAMES,
  WRITING_TYPE_NAMES,
  writingPromptPath,
  writingTypeFromParam,
} from "@/app/hoc/luyen-viet/labels";
import { WordMeter } from "@/app/hoc/luyen-viet/word-meter";
import { ModePicker, PromptFilters } from "./writing-filters";

export const metadata: Metadata = { title: "Luyện viết · Flumii" };

/** Writings in progress, two to a row at most. */
const PROMPT_GRID = "grid grid-cols-1 gap-3 @2xl:grid-cols-2";

type SearchParams = PageProps<"/hoc/luyen-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/hoc/luyen-viet">) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện viết</h1>
        <p className="text-muted-foreground">Chọn một đề rồi viết bài bằng tiếng Anh.</p>
      </header>
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Skeleton className="h-9 w-full max-w-xl" />
            <PageSkeleton />
          </div>
        }
      >
        <PromptList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function PromptList({ searchParams }: { searchParams: SearchParams }) {
  const [{ learner }, params] = await Promise.all([requireLearner(), searchParams]);
  const levelParam = first(params["trinh-do"]);
  const level = isWritingLevel(levelParam) ? levelParam : undefined;
  const type = writingTypeFromParam(first(params["dang-bai"]));
  const everyPrompt = await core.writingPromptsToWrite(learner.id, {});
  // Viết tiếp holds the Writings in progress in every mode and level, so none is lost behind the filters.
  const writing = everyPrompt.filter((prompt) => prompt.status === "writing");
  const atLevel = everyPrompt.filter((prompt) => !level || prompt.level === level);
  const ofType = atLevel.filter((prompt) => prompt.type === type);
  // The topics this mode has prompts for at the level, in their fixed order.
  const topics = WRITING_TOPICS.map((topic) => ({
    key: topic.key,
    name: topic.name,
    count: ofType.filter((prompt) => prompt.topic === topic.key).length,
  })).filter((topic) => topic.count > 0);
  const topicParam = first(params["chu-de"]);
  const chosenTopic = topics.some((t) => t.key === topicParam) ? topicParam : undefined;
  const prompts = chosenTopic ? ofType.filter((prompt) => prompt.topic === chosenTopic) : ofType;
  const counts = Object.fromEntries(
    WRITING_TYPES.map((t) => [t.key, atLevel.filter((prompt) => prompt.type === t.key).length]),
  ) as Record<WritingTypeKey, number>;

  return (
    <div className="flex flex-col gap-6">
      <ModePicker counts={counts} />
      <div className="flex flex-col gap-10">
      {writing.length > 0 && (
        <section aria-labelledby="dang-viet" className="flex flex-col gap-3">
          <h2 id="dang-viet" className="text-lg font-semibold tracking-tight">
            Viết tiếp
          </h2>
          <ul className={PROMPT_GRID}>
            {writing.map((prompt, i) => (
              <li key={prompt.id}>
                <ContinueCard prompt={prompt} first={i === 0} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="de-viet" className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="de-viet" className="flex items-baseline gap-3 text-lg font-semibold tracking-tight">
            {WRITING_TYPE_NAMES[type]}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              {prompts.length} đề
            </span>
          </h2>
          <PromptFilters topics={topics} />
        </div>
        {prompts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center ring-1 ring-foreground/10">
            <PenLine aria-hidden className="size-8 text-muted-foreground" />
            <p className="font-medium">Chưa có đề viết nào ở đây</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Hãy chọn chế độ hoặc trình độ khác. Đề mới sẽ được thêm dần.
            </p>
          </div>
        ) : (
          // By topic in its fixed order; prompts by level within.
          WRITING_TOPICS.map((topic) => {
            const ofTopic = prompts.filter((prompt) => prompt.topic === topic.key);
            if (ofTopic.length === 0) return null;
            const topicId = `chu-de-${topic.key}`;
            return (
              <div key={topic.key} role="group" aria-labelledby={topicId} className="flex flex-col gap-2.5">
                <h3 id={topicId} className="flex items-baseline gap-2 text-sm font-medium text-muted-foreground">
                  {topic.name}
                  <span className="font-normal tabular-nums">{ofTopic.length}</span>
                </h3>
                <ul className="divide-y divide-foreground/10 overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
                  {ofTopic.map((prompt) => (
                    <li key={prompt.id}>
                      <PromptRow prompt={prompt} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </section>
      </div>
    </div>
  );
}

/**
 * A Writing Prompt as a row that opens it: its level, the English task with
 * its Vietnamese under it, the suggested word range and where the Learner
 * is with it.
 */
function PromptRow({ prompt }: { prompt: WritingPromptToWrite }) {
  return (
    <Link
      href={writingPromptPath(prompt.id)}
      className="group flex items-start gap-3 px-4 py-3.5 outline-none transition-colors duration-150 ease-out hover:bg-muted/50 focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <Badge variant="secondary" className="mt-0.5 shrink-0">
        <span className="sr-only">Trình độ </span>
        {prompt.level}
      </Badge>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 @2xl:flex-row @2xl:items-start @2xl:gap-6">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span lang="en" className="line-clamp-2 font-medium text-pretty">
            {prompt.english}
          </span>
          <span className="line-clamp-1 text-sm text-muted-foreground">{prompt.vietnamese}</span>
        </span>
        <span className="flex shrink-0 items-center gap-x-3 pt-1 text-sm text-muted-foreground @2xl:w-44 @2xl:justify-end @2xl:pt-0.5">
          <span className="tabular-nums">
            {prompt.minWords}–{prompt.maxWords} từ
          </span>
          {prompt.status === "writing" ? (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <PenLine aria-hidden className="size-3.5" />
              {WRITING_STATUS_LABELS.writing}
            </span>
          ) : (
            <span className="text-muted-foreground/80">{WRITING_STATUS_LABELS["not-started"]}</span>
          )}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}

/**
 * A Writing in progress as a card to go back to it: the task, its mode
 * and topic, how far the Writing is, and Viết tiếp. Only the `first`
 * card's action is amber, so the screen keeps one focus.
 */
function ContinueCard({ prompt, first }: { prompt: WritingPromptToWrite; first: boolean }) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-start gap-3">
        <Badge variant="secondary" className="mt-0.5 shrink-0">
          <span className="sr-only">Trình độ </span>
          {prompt.level}
        </Badge>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p lang="en" className="line-clamp-2 font-medium text-pretty">
            {prompt.english}
          </p>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            <span>{WRITING_TYPE_NAMES[prompt.type]}</span>
            <span>{WRITING_TOPIC_NAMES[prompt.topic]}</span>
          </p>
        </div>
      </div>
      <WordMeter words={prompt.words} minWords={prompt.minWords} maxWords={prompt.maxWords} />
      <Link
        href={writingPromptPath(prompt.id)}
        className={buttonVariants({ variant: first ? "default" : "outline", className: "self-end" })}
      >
        <PenLine aria-hidden />
        Viết tiếp
      </Link>
    </div>
  );
}
