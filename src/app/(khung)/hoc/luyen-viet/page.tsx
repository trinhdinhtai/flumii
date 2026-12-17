import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, PenLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageSkeleton } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isWritingLevel,
  isWritingType,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingPromptToWrite,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  WRITING_STATUS_LABELS,
  WRITING_TOPIC_NAMES,
  WRITING_TYPE_NAMES,
  writingPromptPath,
} from "@/app/hoc/luyen-viet/labels";
import { WritingFilters } from "./writing-filters";

export const metadata: Metadata = { title: "Luyện viết · Flumii" };

/** Prompts are a sentence or two of English, so two cards to a row at most. */
const PROMPT_GRID = "grid grid-cols-1 gap-3 @2xl:grid-cols-2";

type SearchParams = PageProps<"/hoc/luyen-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/hoc/luyen-viet">) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện viết</h1>
        <p className="max-w-prose text-muted-foreground">
          Chọn chế độ luyện và một đề vừa sức, rồi viết bài bằng tiếng Anh. Bài đang viết được tự lưu
          để bạn viết tiếp lúc khác.
        </p>
      </header>
      <Suspense fallback={<Skeleton className="h-9 w-full max-w-xl" />}>
        <WritingFilters />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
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
  const level = first(params["trinh-do"]);
  const type = first(params["dang-bai"]);
  const prompts = await core.writingPromptsToWrite(learner.id, {
    level: isWritingLevel(level) ? level : undefined,
    type: isWritingType(type) ? type : undefined,
  });

  if (prompts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center ring-1 ring-foreground/10">
        <PenLine aria-hidden className="size-8 text-muted-foreground" />
        <p className="font-medium">Chưa có đề viết nào ở đây</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Hãy chọn chế độ hoặc trình độ khác. Đề mới sẽ được thêm dần.
        </p>
      </div>
    );
  }

  const writing = prompts.filter((prompt) => prompt.status === "writing");

  return (
    <div className="flex flex-col gap-10">
      {writing.length > 0 && (
        <section aria-labelledby="dang-viet" className="flex flex-col gap-3">
          <h2 id="dang-viet" className="text-lg font-semibold tracking-tight">
            Viết tiếp
          </h2>
          <ul className={PROMPT_GRID}>
            {writing.map((prompt) => (
              <li key={prompt.id}>
                <PromptCard prompt={prompt} detail={WRITING_TYPE_NAMES[prompt.type]} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* By practice mode, then by topic, each in its fixed order; prompts by level within. */}
      {WRITING_TYPES.map((type) => {
        const ofType = prompts.filter((prompt) => prompt.type === type.key);
        if (ofType.length === 0) return null;
        const headingId = `che-do-${type.key}`;
        return (
          <section key={type.key} aria-labelledby={headingId} className="flex flex-col gap-5">
            <h2 id={headingId} className="flex items-baseline gap-3 text-lg font-semibold tracking-tight">
              {type.name}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">
                {ofType.length} đề
              </span>
            </h2>
            {WRITING_TOPICS.map((topic) => {
              const ofTopic = ofType.filter((prompt) => prompt.topic === topic.key);
              if (ofTopic.length === 0) return null;
              const topicId = `${headingId}-${topic.key}`;
              return (
                <div key={topic.key} role="group" aria-labelledby={topicId} className="flex flex-col gap-2.5">
                  <h3 id={topicId} className="text-sm font-medium text-muted-foreground">
                    {topic.name}
                  </h3>
                  <ul className={PROMPT_GRID}>
                    {ofTopic.map((prompt) => (
                      <li key={prompt.id}>
                        <PromptCard prompt={prompt} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/**
 * A Writing Prompt as a card that opens it: its level, the English task,
 * the suggested word range and where the Learner is with it. `detail`
 * comes first in the line under the task, for when the card stands
 * outside its mode and topic.
 */
function PromptCard({ prompt, detail }: { prompt: WritingPromptToWrite; detail?: string }) {
  const inProgress = prompt.status === "writing";
  return (
    <Link
      href={writingPromptPath(prompt.id)}
      className="group flex h-full items-start gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Badge variant="secondary" className="mt-0.5 shrink-0">
        <span className="sr-only">Trình độ </span>
        {prompt.level}
      </Badge>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span lang="en" className="line-clamp-2 font-medium text-pretty">
          {prompt.english}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {detail && <span>{detail}</span>}
          {detail && <span>{WRITING_TOPIC_NAMES[prompt.topic]}</span>}
          <span className="tabular-nums">
            {prompt.minWords}–{prompt.maxWords} từ
          </span>
          {inProgress ? (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <PenLine aria-hidden className="size-3.5" />
              {WRITING_STATUS_LABELS.writing}
            </span>
          ) : (
            <span>{WRITING_STATUS_LABELS["not-started"]}</span>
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
