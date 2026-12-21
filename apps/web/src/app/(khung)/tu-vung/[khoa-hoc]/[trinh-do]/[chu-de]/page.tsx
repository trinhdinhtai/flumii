import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { CircleCheck, GraduationCap, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import type { Accent, DeckWord, DeckWordStatus } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  learnPath,
  partOfSpeechLabel,
  practicePath,
} from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { LearnModeDialog } from "@/components/learn-mode-dialog";
import { Ipa } from "@/app/ipa";
import { WordAudioButton } from "@/components/word-audio-button";
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";
import { WordsSkeleton } from "@/components/loading";
import { TOPIC_ICONS } from "../../../topic-icons";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]">;

async function deckOf(params: Props["params"]) {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  return deckAt(course, level, topic);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await deckOf(params);
  return { title: `${found?.deck.topic.name ?? "Bộ từ"} · Flumii` };
}

/**
 * A Curated Deck's Words, each with where it stands for the Learner.
 * Learning straight away is the way in from the level page; this list is
 * reached from the dialog that chooses how to learn.
 */
export default function DeckPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Suspense fallback={<WordsSkeleton />}>
        <DeckWords params={params} />
      </Suspense>
    </div>
  );
}

/**
 * How each status shows, in the order the summary lists them: Đã học
 * stands out, Để sau and Chưa học stay quiet.
 */
const STATUSES: Record<
  DeckWordStatus,
  { label: string; variant: "outline" | "secondary"; learned?: boolean }
> = {
  new: { label: "Chưa học", variant: "outline" },
  later: { label: "Để sau", variant: "secondary" },
  learned: { label: "Đã học", variant: "outline", learned: true },
};
const STATUS_ORDER = Object.keys(STATUSES) as DeckWordStatus[];

async function DeckWords({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const found = await deckOf(params);
  if (!found) notFound();
  const { deck } = found;
  const words = await core.deckWordsFor(learner.id, deck.slug);
  if (!words) notFound();
  const [lists, holding] = await Promise.all([
    core.wordLists(learner.id),
    core.listsHoldingWords(
      learner.id,
      words.map((w) => w.id),
    ),
  ]);
  const listChoices = lists.map(({ id, name }) => ({ id, name }));

  const counts = Object.fromEntries(
    STATUS_ORDER.map((status) => [status, words.filter((w) => w.status === status).length]),
  ) as Record<DeckWordStatus, number>;
  const total = words.length;
  const done = total > 0 && counts.learned === total;
  const Icon = TOPIC_ICONS[deck.topic.key];

  return (
    <>
      {/* Where the Deck sits, and the way back, is the breadcrumb in the frame's bar (@thanh). */}
      <header className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
          >
            <Icon className="size-6" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">
              {deck.topic.name}
            </h1>
            <p className="text-muted-foreground">
              <span className="tabular-nums">{total}</span> từ
            </p>
          </div>
        </div>
        <Progress
          value={counts.learned}
          max={Math.max(total, 1)}
          aria-valuetext={`${counts.learned}/${total} từ đã học`}
        >
          <ProgressLabel>Đã học</ProgressLabel>
          <span className="ml-auto text-sm text-muted-foreground tabular-nums">
            {counts.learned}/{total} từ
          </span>
        </Progress>
        <ul className="flex flex-wrap gap-2" aria-label="Số từ theo trạng thái">
          {STATUS_ORDER.map((status) => (
            <li key={status}>
              <StatusBadge status={status}>
                {STATUSES[status].label}{" "}
                <span className="tabular-nums">{counts[status]}</span>
              </StatusBadge>
            </li>
          ))}
        </ul>
        {total > 0 && (
          <LearnModeDialog
            topicName={deck.topic.name}
            href={done ? practicePath(deck) : learnPath(deck)}
            practice={done}
            className={buttonVariants({ size: "lg", className: "self-start" })}
          >
            {done ? <Repeat aria-hidden /> : <GraduationCap aria-hidden />}
            {done ? "Luyện lại" : "Học từ mới"}
          </LearnModeDialog>
        )}
      </header>

      {total === 0 ? (
        <p className="text-muted-foreground">Bộ từ này chưa có từ nào.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {words.map((word) => (
            <WordRow
              key={word.id}
              word={word}
              accent={learner.accent}
              save={
                <SaveWordMenu word={word} lists={listChoices} holding={holding[word.id] ?? []} />
              }
            />
          ))}
        </ol>
      )}
    </>
  );
}

function WordRow({
  word,
  accent,
  save,
}: {
  word: DeckWord;
  accent: Accent;
  /** The menu that saves the Word to the Learner's lists. */
  save: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-4 pr-3 pl-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span lang="en" className="font-medium break-words">
            {word.term}
          </span>
          <span className="text-sm text-muted-foreground italic">
            {partOfSpeechLabel(word.partOfSpeech)}
          </span>
        </p>
        <div className="-my-1 flex items-center gap-1 text-sm text-muted-foreground">
          <Ipa word={word} accent={accent} />
          <WordAudioButton word={word} accent={accent} />
        </div>
        <p>{word.meaning}</p>
      </div>
      <StatusBadge status={word.status} className="mt-0.5 shrink-0">
        {STATUSES[word.status].label}
      </StatusBadge>
      {save}
    </li>
  );
}

function StatusBadge({
  status,
  className,
  children,
}: {
  status: DeckWordStatus;
  className?: string;
  children: ReactNode;
}) {
  const { variant, learned } = STATUSES[status];
  return (
    <Badge variant={variant} className={cn(learned && "text-primary", className)}>
      {learned && <CircleCheck aria-hidden />}
      {children}
    </Badge>
  );
}
