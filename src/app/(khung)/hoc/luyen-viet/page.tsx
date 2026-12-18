import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChevronRight, PenLine, Shuffle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isWritingLevel,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingPromptToWrite,
  type WritingTopicKey,
  type WritingTypeKey,
} from "@/core";
import { cn } from "@/lib/utils";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  WRITING_STATUS_LABELS,
  WRITING_TOPIC_NAMES,
  WRITING_TYPE_NAMES,
  RANDOM_SENTENCES,
  sentencePath,
  writingPromptPath,
  writingTypeFromParam,
} from "@/app/hoc/luyen-viet/labels";
import { WRITING_TOPIC_ICONS } from "@/app/hoc/luyen-viet/topic-icons";
import { WRITING_TYPE_ICONS } from "@/app/hoc/luyen-viet/type-icons";
import { LevelFilter, ModePicker } from "./writing-filters";

export const metadata: Metadata = { title: "Luyện viết · Flumii" };

type SearchParams = PageProps<"/hoc/luyen-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/hoc/luyen-viet">) {
  return (
    <Suspense
      fallback={
        <div className="flex w-full flex-col gap-6">
          <PageHeader />
          <Skeleton className="h-9 w-full max-w-xl" />
          <PageSkeleton />
        </div>
      }
    >
      <PromptList searchParams={searchParams} />
    </Suspense>
  );
}

function PageHeader() {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">Luyện viết</h1>
      <p className="text-muted-foreground">Chọn một đề rồi viết bài bằng tiếng Anh.</p>
    </header>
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
  // Viết tiếp holds the Writing last saved, in any mode and level; the others show in the list.
  const latest = everyPrompt
    .filter((prompt) => prompt.savedAt)
    .reduce<WritingPromptToWrite | undefined>(
      (found, prompt) => (!found || prompt.savedAt! > found.savedAt! ? prompt : found),
      undefined,
    );
  const atLevel = everyPrompt.filter((prompt) => !level || prompt.level === level);
  const prompts = atLevel.filter((prompt) => prompt.type === type);
  // Câu ngẫu nhiên needs Dịch câu sentences at the chosen level.
  const sentences = atLevel.filter((prompt) => prompt.type === "dich-cau").length;
  const counts = Object.fromEntries(
    WRITING_TYPES.map((t) => [t.key, atLevel.filter((prompt) => prompt.type === t.key).length]),
  ) as Record<WritingTypeKey, number>;

  return (
    // Phones: the head, the quick starts, the list, then the progress. Wide screens: the head and
    // the list on the left; the quick starts and the progress in one column on the right, from the top.
    <div className="grid w-full gap-x-8 gap-y-6 [grid-template-areas:'head'_'start'_'list'_'progress'] lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-10 lg:grid-rows-[auto_auto_1fr] lg:[grid-template-areas:'head_start'_'list_start'_'list_progress']">
      <div className="[grid-area:head]">
        <PageHeader />
      </div>
      {(latest || sentences > 0) && (
        <div className="flex flex-col gap-3 [grid-area:start]">
          {latest && (
            <section aria-label="Viết tiếp">
              {latest.type === "dich-cau" ? (
                <TopicContinueCard topic={latest.topic} {...sentencesWritten(everyPrompt, latest.topic)} />
              ) : (
                <ContinueCard prompt={latest} />
              )}
            </section>
          )}
          {sentences > 0 && (
            <section aria-label="Câu ngẫu nhiên">
              {/* Amber only when Viết tiếp is not there to take it. */}
              <RandomCard level={level} primary={!latest} />
            </section>
          )}
        </div>
      )}
      <div className="@container flex min-w-0 flex-col gap-6 [grid-area:list] lg:pt-2">
        <ModePicker counts={counts} />
        <div className="flex flex-col gap-10">
          <section aria-labelledby="de-viet" className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="de-viet" className="text-lg font-semibold tracking-tight">
                Chọn chủ đề
              </h2>
              <LevelFilter />
            </div>
            {prompts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center ring-1 ring-foreground/10">
                <PenLine aria-hidden className="size-8 text-muted-foreground" />
                <p className="font-medium">Chưa có đề viết nào ở đây</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Hãy chọn chế độ hoặc trình độ khác. Đề mới sẽ được thêm dần.
                </p>
              </div>
            ) : type === "dich-cau" ? (
              <ul className={TOPIC_GRID}>
                {WRITING_TOPICS.map((topic) => {
                  const ofTopic = prompts.filter((prompt) => prompt.topic === topic.key);
                  if (ofTopic.length === 0) return null;
                  return (
                    <li key={topic.key}>
                      <TopicCard
                        topic={topic.key}
                        count={ofTopic.length}
                        written={ofTopic.filter((prompt) => prompt.status === "writing").length}
                        level={level}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              // By topic in its fixed order; prompts by level within.
              WRITING_TOPICS.map((topic) => {
                const ofTopic = prompts.filter((prompt) => prompt.topic === topic.key);
                if (ofTopic.length === 0) return null;
                const topicId = `chu-de-${topic.key}`;
                return (
                  <div key={topic.key} role="group" aria-labelledby={topicId} className="flex flex-col gap-2.5">
                    <h3 id={topicId} className="flex items-center gap-2.5 text-sm font-medium">
                      <TopicIconTile topic={topic.key} className="size-7 rounded-lg" />
                      {topic.name}
                      <span className="font-normal text-muted-foreground tabular-nums">{ofTopic.length}</span>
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
      <WritingProgress prompts={everyPrompt} />
    </div>
  );
}

/**
 * The Learner's own progress across every level: how many prompts they
 * have written to, how many words, and how far each mode is.
 */
function WritingProgress({ prompts }: { prompts: WritingPromptToWrite[] }) {
  const written = prompts.filter((prompt) => prompt.status === "writing");
  const words = written.reduce((sum, prompt) => sum + prompt.words, 0);
  const modes = WRITING_TYPES.map((type) => {
    const ofType = prompts.filter((prompt) => prompt.type === type.key);
    return {
      key: type.key,
      count: ofType.length,
      written: ofType.filter((prompt) => prompt.status === "writing").length,
    };
  }).filter((mode) => mode.count > 0);

  return (
    <aside
      aria-labelledby="tien-do"
      className="flex flex-col gap-5 self-start rounded-2xl bg-card p-5 ring-1 ring-foreground/10 [grid-area:progress]"
    >
      <h2 id="tien-do" className="font-semibold tracking-tight">
        Tiến độ của bạn
      </h2>
      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted-foreground">Đề đã viết</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {written.length}
            <span className="text-base font-normal text-muted-foreground">/{prompts.length}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted-foreground">Số từ đã viết</dt>
          <dd className="text-2xl font-semibold tabular-nums">{words.toLocaleString("vi-VN")}</dd>
        </div>
      </dl>
      <ul aria-label="Theo chế độ luyện" className="flex flex-col gap-3.5">
        {modes.map((mode) => {
          const Icon = WRITING_TYPE_ICONS[mode.key];
          return (
            <li key={mode.key} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-2 text-sm">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                <span className="flex-1 font-medium">{WRITING_TYPE_NAMES[mode.key]}</span>
                <span className="text-muted-foreground tabular-nums">
                  {mode.written}/{mode.count}
                </span>
              </p>
              <div
                role="meter"
                aria-label={`${WRITING_TYPE_NAMES[mode.key]}: đã viết`}
                aria-valuemin={0}
                aria-valuemax={mode.count}
                aria-valuenow={mode.written}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-foreground"
                  style={{ width: `${(mode.written / mode.count) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** How many Dịch câu sentences `topic` has, at every level, and how many are under way. */
function sentencesWritten(prompts: WritingPromptToWrite[], topic: WritingTopicKey) {
  const sentences = prompts.filter((prompt) => prompt.type === "dich-cau" && prompt.topic === topic);
  return {
    count: sentences.length,
    written: sentences.filter((prompt) => prompt.status === "writing").length,
  };
}

/** A topic's icon on a quiet tile, as Từ vựng shows its topics. */
function TopicIconTile({ topic, className }: { topic: WritingTopicKey; className?: string }) {
  const Icon = WRITING_TOPIC_ICONS[topic];
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center bg-muted text-foreground/70", className)}
    >
      <Icon className="size-4" />
    </span>
  );
}

/** A run of up to RANDOM_SENTENCE_COUNT random Dịch câu sentences of every topic, at the chosen level. */
function RandomCard({ level, primary }: { level: string | undefined; primary: boolean }) {
  return (
    <ActionStrip
      href={sentencePath(RANDOM_SENTENCES, undefined, level)}
      lead={
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70">
          <Shuffle className="size-4" />
        </span>
      }
      title="Câu ngẫu nhiên"
      detail={`Mọi chủ đề, ${level ? `trình độ ${level}` : "mọi trình độ"}`}
      action="Luyện"
      icon={<Shuffle aria-hidden />}
      primary={primary}
    />
  );
}

/**
 * A Dịch câu topic as a card that opens its sentences, one after another:
 * how many there are at the chosen level and how many the Learner wrote.
 */
function TopicCard({
  topic,
  count,
  written,
  level,
}: {
  topic: WritingTopicKey;
  count: number;
  written: number;
  level: string | undefined;
}) {
  return (
    <Link
      href={sentencePath(topic, undefined, level)}
      className="group flex h-full items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <TopicIconTile topic={topic} className="size-10 rounded-xl" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold tracking-tight">{WRITING_TOPIC_NAMES[topic]}</span>
        <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
          <span>{count} câu</span>
          {written > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <PenLine aria-hidden className="size-3.5" />
              Đã viết {written}
            </span>
          )}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}

/** A Dịch câu topic with sentences under way, to go back to it. */
function TopicContinueCard({ topic, count, written }: { topic: WritingTopicKey; count: number; written: number }) {
  return (
    <ActionStrip
      href={sentencePath(topic)}
      lead={<TopicIconTile topic={topic} className="size-10 rounded-xl" />}
      title={WRITING_TOPIC_NAMES[topic]}
      detail={`${WRITING_TYPE_NAMES["dich-cau"]}, đã viết ${written}/${count} câu`}
    />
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

/** A Writing in progress, to go back to it. */
function ContinueCard({ prompt }: { prompt: WritingPromptToWrite }) {
  return (
    <ActionStrip
      href={writingPromptPath(prompt.id)}
      lead={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-xs font-semibold">
          <span className="sr-only">Trình độ </span>
          {prompt.level}
        </span>
      }
      title={<span lang="en">{prompt.english}</span>}
      detail={`${WRITING_TYPE_NAMES[prompt.type]}, ${prompt.words}/${prompt.minWords}–${prompt.maxWords} từ`}
    />
  );
}

/** One row at the head of the page that takes the Learner straight to writing. */
function ActionStrip({
  href,
  lead,
  title,
  detail,
  action = "Viết tiếp",
  icon = <PenLine aria-hidden />,
  primary = true,
}: {
  href: string;
  lead: ReactNode;
  title: ReactNode;
  detail: string;
  action?: string;
  icon?: ReactNode;
  /** Whether its action is the page's amber one. */
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-wrap items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-foreground/10 outline-none lg:p-4 transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {lead}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{title}</span>
        <span className="truncate text-sm text-muted-foreground tabular-nums">{detail}</span>
      </span>
      <span
        className={buttonVariants({
          size: "sm",
          variant: primary ? "default" : "outline",
          className: "w-24 shrink-0 lg:w-full",
        })}
      >
        {icon}
        {action}
      </span>
    </Link>
  );
}
