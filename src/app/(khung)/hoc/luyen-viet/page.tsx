import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ChevronRight, PenLine, Shuffle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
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
  WRITING_FILTER_COOKIES,
  writingLevelFromParam,
  writingTypeFromParam,
} from "@/app/hoc/luyen-viet/labels";
import { WRITING_TOPIC_ICONS } from "@/app/hoc/luyen-viet/topic-icons";
import { WRITING_TYPE_ICONS } from "@/app/hoc/luyen-viet/type-icons";
import { WordMeter } from "@/app/hoc/luyen-viet/word-meter";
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
  const [{ learner }, params, cookieStore] = await Promise.all([requireLearner(), searchParams, cookies()]);
  // The URL's mode and level, else the Learner's last choice, else the defaults.
  const level = writingLevelFromParam(
    first(params["trinh-do"]) ?? cookieStore.get(WRITING_FILTER_COOKIES["trinh-do"])?.value,
  );
  const type = writingTypeFromParam(
    first(params["dang-bai"]) ?? cookieStore.get(WRITING_FILTER_COOKIES["dang-bai"])?.value,
  );
  const everyPrompt = await core.writingPromptsToWrite(learner.id, {});
  // Viết tiếp holds the Writing last saved, in any mode and level; the others show in the list.
  const latest = everyPrompt
    .filter((prompt) => prompt.savedAt)
    .reduce<WritingPromptToWrite | undefined>(
      (found, prompt) => (!found || prompt.savedAt! > found.savedAt! ? prompt : found),
      undefined,
    );
  const atLevel = everyPrompt.filter((prompt) => prompt.level === level);
  const prompts = atLevel.filter((prompt) => prompt.type === type);
  // Câu ngẫu nhiên needs Dịch câu sentences at the chosen level.
  const sentences = atLevel.filter((prompt) => prompt.type === "dich-cau").length;
  const counts = Object.fromEntries(
    WRITING_TYPES.map((t) => [t.key, atLevel.filter((prompt) => prompt.type === t.key).length]),
  ) as Record<WritingTypeKey, number>;

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Left: what to write, by topic. Right: the Learner's progress; under the list on phones. */}
      <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <QuickStart latest={latest} prompts={everyPrompt} level={level} sentences={sentences} />
          <section aria-labelledby="chon-chu-de" className="@container flex min-w-0 flex-col gap-6">
            <div className="flex flex-col gap-3 border-b border-foreground/10 xl:flex-row xl:items-end xl:justify-between">
              <ModePicker mode={type} counts={counts} />
              <div className="pb-3 xl:pb-2">
                <LevelFilter level={level} />
              </div>
            </div>
            <h2 id="chon-chu-de" className="-mb-2 text-lg font-semibold tracking-tight">
              Chọn chủ đề
            </h2>
            {prompts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center ring-1 ring-foreground/10">
                <PenLine aria-hidden className="size-8 text-muted-foreground" />
                <p className="font-medium">Chưa có đề viết nào ở đây</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Hãy chọn chế độ hoặc trình độ khác. Đề mới sẽ được thêm dần.
                </p>
              </div>
            ) : type === "dich-cau" ? (
              <ul aria-label="Chủ đề" className={TOPIC_GRID}>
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
        <WritingProgress prompts={everyPrompt} />
      </div>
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
      className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 lg:sticky lg:top-6"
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

/**
 * The head of the list: the page's title, then the Writing the Learner
 * was last on, with Viết tiếp, and Câu ngẫu nhiên.
 */
function QuickStart({
  latest,
  prompts,
  level,
  sentences,
}: {
  latest: WritingPromptToWrite | undefined;
  prompts: WritingPromptToWrite[];
  level: string | undefined;
  /** How many Dịch câu sentences there are at the chosen level. */
  sentences: number;
}) {
  const continueHref = latest
    ? latest.type === "dich-cau"
      ? sentencePath(latest.topic)
      : writingPromptPath(latest.id)
    : undefined;

  return (
    <section className="flex flex-col gap-6 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
      <PageHeader />
      {(latest || sentences > 0) && (
        <div aria-labelledby="bat-dau" role="group" className="flex flex-col gap-4 border-t border-foreground/10 pt-5 lg:flex-row lg:items-center lg:gap-8">
          <h2 id="bat-dau" className="sr-only">
            {latest ? "Viết tiếp" : "Bắt đầu nhanh"}
          </h2>
          {latest ? (
            latest.type === "dich-cau" ? (
              <LatestTopic topic={latest.topic} {...sentencesWritten(prompts, latest.topic)} />
            ) : (
              <LatestPrompt prompt={latest} />
            )
          ) : (
            <div className="flex shrink-0 items-center gap-4">
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70">
                <Shuffle className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-lg font-semibold tracking-tight">Câu ngẫu nhiên</p>
                <p className="text-sm text-muted-foreground">
                  Dịch câu từ mọi chủ đề, {level ? `trình độ ${level}` : "mọi trình độ"}
                </p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            {continueHref && (
              <Link href={continueHref} className={buttonVariants({ size: "lg" })}>
                <PenLine aria-hidden />
                Viết tiếp
              </Link>
            )}
            {sentences > 0 && (
              <Link
                href={sentencePath(RANDOM_SENTENCES, undefined, level)}
                // Amber only when Viết tiếp is not there to take it.
                className={buttonVariants({ size: "lg", variant: latest ? "outline" : "default" })}
              >
                <Shuffle aria-hidden />
                Câu ngẫu nhiên - {level}
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** The Dịch câu topic the Learner was last on: how many of its sentences they wrote. */
function LatestTopic({ topic, count, written }: { topic: WritingTopicKey; count: number; written: number }) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-8 gap-y-3">
      <div className="flex shrink-0 items-center gap-4">
        <TopicIconTile topic={topic} className="size-12 rounded-xl" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-lg font-semibold tracking-tight">{WRITING_TOPIC_NAMES[topic]}</p>
          <p className="text-sm text-muted-foreground">Viết tiếp {WRITING_TYPE_NAMES["dich-cau"]}</p>
        </div>
      </div>
      <Progress value={written} max={count} label="Số câu đã viết">
        <span className="font-medium text-foreground">{written}</span> / {count} câu đã viết
      </Progress>
    </div>
  );
}

/** The Writing the Learner was last on: its task and how long it is. */
function LatestPrompt({ prompt }: { prompt: WritingPromptToWrite }) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-8 gap-y-3">
      <div className="flex min-w-0 basis-72 items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted text-sm font-semibold">
          <span className="sr-only">Trình độ </span>
          {prompt.level}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p lang="en" className="line-clamp-2 text-lg font-semibold tracking-tight text-pretty">
            {prompt.english}
          </p>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            <span>{WRITING_TYPE_NAMES[prompt.type]}</span>
            <span>{WRITING_TOPIC_NAMES[prompt.topic]}</span>
          </p>
        </div>
      </div>
      <WordMeter words={prompt.words} minWords={prompt.minWords} maxWords={prompt.maxWords} className="max-w-xs min-w-40 flex-1" />
    </div>
  );
}

/** A thin bar of `value` out of `max`, with what it means under it. */
function Progress({
  value,
  max,
  label,
  children,
}: {
  value: number;
  max: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex max-w-xs min-w-40 flex-1 flex-col gap-1.5">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-foreground"
          style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">{children}</p>
    </div>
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
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold tracking-tight">{WRITING_TOPIC_NAMES[topic]}</span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {written > 0 ? `${written}/${count}` : `${count} câu`}
          </span>
        </span>
        <span aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-foreground"
            style={{ width: `${(written / count) * 100}%` }}
          />
        </span>
        <span className="sr-only">
          {count} câu, đã viết {written}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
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
