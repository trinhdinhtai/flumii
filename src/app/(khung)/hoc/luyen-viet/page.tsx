import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PenLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageSkeleton } from "@/components/loading";
import {
  isWritingLevel,
  isWritingType,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingPromptToWrite,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { WRITING_STATUS_LABELS, writingPromptPath } from "@/app/hoc/luyen-viet/labels";
import { WritingFilters } from "./writing-filters";

export const metadata: Metadata = { title: "Luyện viết · Flumii" };

type SearchParams = PageProps<"/hoc/luyen-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/hoc/luyen-viet">) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện viết</h1>
        <p className="text-muted-foreground">Chọn một đề viết rồi viết bài bằng tiếng Anh.</p>
      </header>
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

  return (
    <div className="flex flex-col gap-4">
      <WritingFilters />
      {prompts.length === 0 ? (
        <p className="rounded-xl p-6 text-center text-muted-foreground ring-1 ring-foreground/10">
          Chưa có đề viết nào phù hợp. Hãy thử trình độ hoặc dạng bài khác.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {/* By practice mode, then by topic, each in its fixed order; prompts by level within. */}
          {WRITING_TYPES.map((type) => {
            const ofType = prompts.filter((prompt) => prompt.type === type.key);
            if (ofType.length === 0) return null;
            const headingId = `che-do-${type.key}`;
            return (
              <section key={type.key} aria-labelledby={headingId} className="flex flex-col gap-4">
                <h2 id={headingId} className="flex items-baseline gap-2 text-lg font-semibold tracking-tight">
                  {type.name}
                  <span className="text-sm font-normal text-muted-foreground tabular-nums">
                    {ofType.length} đề
                  </span>
                </h2>
                {WRITING_TOPICS.map((topic) => {
                  const ofTopic = ofType.filter((prompt) => prompt.topic === topic.key);
                  if (ofTopic.length === 0) return null;
                  return (
                    <div key={topic.key} className="flex flex-col gap-2">
                      <h3 className="text-sm font-medium text-muted-foreground">{topic.name}</h3>
                      <ul className="flex flex-col gap-3">
                        {ofTopic.map((prompt) => (
                          <li key={prompt.id}>
                            <PromptLink prompt={prompt} />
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
      )}
    </div>
  );
}

function PromptLink({ prompt }: { prompt: WritingPromptToWrite }) {
  return (
    <Link
      href={writingPromptPath(prompt.id)}
      className="flex flex-col gap-2 rounded-xl p-4 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <p lang="en" className="line-clamp-2 font-medium">
        {prompt.english}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>
          {prompt.level} ·{" "}
          <span className="tabular-nums">
            {prompt.minWords}–{prompt.maxWords} từ
          </span>
        </span>
        {prompt.status === "writing" ? (
          <Badge variant="secondary">
            <PenLine aria-hidden />
            {WRITING_STATUS_LABELS.writing}
          </Badge>
        ) : (
          <span>{WRITING_STATUS_LABELS["not-started"]}</span>
        )}
      </div>
    </Link>
  );
}
