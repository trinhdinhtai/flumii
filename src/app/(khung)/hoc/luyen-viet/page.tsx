import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { ChevronRight, PenLine, Shuffle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { ActionRow } from "@/components/today-panel";
import {
  WRITING_LEVELS,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingLevel,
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
  RANDOM_SENTENCE_COUNT,
  sentencePath,
  WRITING_TYPE_DESCRIPTIONS,
  writingPromptPath,
  WRITING_FILTER_COOKIES,
  writingLevelFromParam,
  writingTypeFromParam,
} from "@/app/hoc/luyen-viet/labels";
import { WRITING_TOPIC_ICONS } from "@/app/hoc/luyen-viet/topic-icons";
import { WRITING_TYPE_ICONS } from "@/app/hoc/luyen-viet/type-icons";
import { ChoiceResults, LevelFilter, ModePicker, WritingChoices } from "./writing-filters";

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
      <p className="text-pretty text-muted-foreground">Viết tiếng Anh, từ dịch từng câu tới bài thi TOEIC, IELTS.</p>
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
            <WritingChoices>
              <ModePicker mode={type} counts={counts} />
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  {/* Dịch câu is practised by topic; the other modes by đề. */}
                  <h2 id="chon-chu-de" className="text-lg font-semibold tracking-tight">
                    {type === "dich-cau" ? "Chọn chủ đề" : "Chọn đề"}
                  </h2>
                  <LevelFilter level={level} />
                </div>
                <p className="text-sm text-pretty text-muted-foreground">{WRITING_TYPE_DESCRIPTIONS[type]}</p>
              </div>
              <ChoiceResults>
                {prompts.length === 0 ? (
                  // Every mode can be picked: one without prompts at this level says so here.
                  <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center ring-1 ring-foreground/10">
                    <PenLine aria-hidden className="size-8 text-muted-foreground" />
                    <p className="font-medium">
                      Chưa có đề {WRITING_TYPE_NAMES[type]} ở trình độ {level}
                    </p>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      Hãy chọn trình độ khác. Đề mới sẽ được thêm dần.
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
              </ChoiceResults>
            </WritingChoices>
          </section>
        </div>
        <WritingProgress type={type} level={level} prompts={everyPrompt} />
      </div>
    </div>
  );
}

/**
 * The Learner's progress in the chosen mode, across every level: how many
 * of its prompts they have written to, how many words, and how far each
 * level is, the chosen one marked.
 */
function WritingProgress({
  type,
  level,
  prompts,
}: {
  type: WritingTypeKey;
  level: WritingLevel;
  /** Every prompt to write, of every mode and level. */
  prompts: WritingPromptToWrite[];
}) {
  const ofType = prompts.filter((prompt) => prompt.type === type);
  const written = ofType.filter((prompt) => prompt.status === "writing");
  const words = written.reduce((sum, prompt) => sum + prompt.words, 0);
  const unit = type === "dich-cau" ? "câu" : "đề";
  const levels = WRITING_LEVELS.map((key) => {
    const atLevel = ofType.filter((prompt) => prompt.level === key);
    return {
      key,
      count: atLevel.length,
      written: atLevel.filter((prompt) => prompt.status === "writing").length,
    };
  }).filter((row) => row.count > 0);
  const Icon = WRITING_TYPE_ICONS[type];

  return (
    <aside
      aria-labelledby="tien-do"
      className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 lg:sticky lg:top-6"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="tien-do" className="flex items-center gap-2 font-semibold tracking-tight">
          <Icon aria-hidden className="size-4 text-muted-foreground" />
          Tiến độ {WRITING_TYPE_NAMES[type]}
        </h2>
        {/* The list counts at the chosen level; this panel counts every level, so it says so. */}
        <p className="text-sm text-muted-foreground">Ở mọi trình độ</p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted-foreground">{unit === "câu" ? "Câu đã viết" : "Đề đã viết"}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {written.length}
            <span className="text-base font-normal text-muted-foreground">/{ofType.length}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted-foreground">Số từ đã viết</dt>
          <dd className="text-2xl font-semibold tabular-nums">{words.toLocaleString("vi-VN")}</dd>
        </div>
      </dl>
      {levels.length > 0 && (
        <ul aria-label="Theo trình độ" className="flex flex-col gap-3.5">
          {levels.map((row) => (
            <li key={row.key} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-2 text-sm">
                <span className={cn("flex-1", row.key === level ? "font-semibold" : "font-medium text-muted-foreground")}>
                  Trình độ {row.key}
                  {row.key === level && <span className="sr-only"> (đang chọn)</span>}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  Đã viết {row.written}/{row.count} {unit}
                </span>
              </p>
              <div
                role="meter"
                aria-label={`Trình độ ${row.key}: đã viết`}
                aria-valuemin={0}
                aria-valuemax={row.count}
                aria-valuenow={row.written}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-foreground"
                  style={{ width: `${(row.written / row.count) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

/**
 * The head of the list, as Từ vựng's: the page's title, then Câu ngẫu
 * nhiên at the chosen level and Viết tiếp for the Writing last saved.
 */
function QuickStart({
  latest,
  prompts,
  level,
  sentences,
}: {
  latest: WritingPromptToWrite | undefined;
  prompts: WritingPromptToWrite[];
  level: WritingLevel;
  /** How many Dịch câu sentences there are at the chosen level. */
  sentences: number;
}) {
  const topicWritten =
    latest?.type === "dich-cau" ? sentencesWritten(prompts, latest.topic, latest.level) : undefined;
  return (
    <section className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
      <PageHeader />
      {(latest || sentences > 0) && (
        <div className="grid gap-2 sm:grid-cols-2">
          {sentences > 0 && (
            <ActionRow
              href={sentencePath(RANDOM_SENTENCES, undefined, level)}
              // Amber only when Viết tiếp is not there to take it.
              primary={!latest}
              icon={Shuffle}
              title={`Câu ngẫu nhiên - ${level}`}
              // A run holds at most RANDOM_SENTENCE_COUNT of them.
              count={`${Math.min(sentences, RANDOM_SENTENCE_COUNT)} câu`}
            />
          )}
          {latest &&
            (latest.type === "dich-cau" ? (
              <ActionRow
                // The run the sentence under way is in: its topic at its level, opened on it.
                href={sentencePath(latest.topic, latest.id, latest.level)}
                primary
                icon={PenLine}
                title={`Viết tiếp: ${WRITING_TOPIC_NAMES[latest.topic]} - ${latest.level}`}
                count={`${topicWritten!.written}/${topicWritten!.count} câu`}
              />
            ) : (
              <ActionRow
                href={writingPromptPath(latest.id)}
                primary
                icon={PenLine}
                title={`Viết tiếp: ${WRITING_TYPE_NAMES[latest.type]}`}
                count={`${latest.words}/${latest.minWords}–${latest.maxWords} từ`}
              />
            ))}
        </div>
      )}
    </section>
  );
}

/** How many Dịch câu sentences `topic` has at `level`, and how many are under way. */
function sentencesWritten(prompts: WritingPromptToWrite[], topic: WritingTopicKey, level: WritingLevel) {
  const sentences = prompts.filter(
    (prompt) => prompt.type === "dich-cau" && prompt.topic === topic && prompt.level === level,
  );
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
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-0.5"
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
        className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-0.5"
      />
    </Link>
  );
}
