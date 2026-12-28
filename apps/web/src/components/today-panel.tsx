import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, CircleCheck, Play, RotateCcw, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DeckInProgress, Progress as LearnerProgress } from "@flumii/core";
import { learnPath, levelLabel } from "@/app/tu-vung-labels";

const panel = "grid rounded-2xl bg-card ring-1 ring-foreground/10";

/**
 * Today's vocabulary study for a Learner who has learned Words: how they
 * review, the way into Ôn tập and the Deck they last left part way, beside
 * where their Cards stand. Shown whether or not Cards are due, so the
 * way into Ôn tập stays put.
 */
export function TodayPanel({
  progress,
  resume,
}: {
  progress: LearnerProgress;
  /** The Deck in progress the Learner last sorted a Word of, if any. */
  resume?: DeckInProgress;
}) {
  const { dueToday, waitingToday, reviewCount, accuracy } = progress;
  const dueTomorrow = progress.forecast[0]?.dueCount ?? 0;
  const due = dueToday > 0;

  return (
    <section aria-labelledby="thong-ke-hoc-tap" className={cn(panel, "md:grid-cols-2")}>
      <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-6">
        <h2 id="thong-ke-hoc-tap" className="font-medium">
          Thống kê học tập
        </h2>
        <dl className="grid grid-cols-3 gap-x-4 gap-y-4">
          <Figure label="Đến hạn" value={count(dueToday)} />
          <Figure label="Lần ôn tập" value={count(reviewCount)} />
          <Figure
            label="Độ chính xác"
            value={
              accuracy === null ? (
                <>
                  <span aria-hidden>—</span>
                  <span className="sr-only">chưa có lượt ôn nào trong 30 ngày</span>
                </>
              ) : (
                `${Math.round(accuracy * 100)}%`
              )
            }
          />
        </dl>
        {!due && (
          <p className="flex items-start gap-2 text-sm">
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            {waitingToday > 0 ? (
              <span>
                Đã ôn hết thẻ đến hạn.{" "}
                <span className="text-muted-foreground">
                  Lát nữa có {count(waitingToday)} thẻ chờ ôn lại.
                </span>
              </span>
            ) : (
              <span>
                Đã ôn hết hôm nay.{" "}
                <span className="text-muted-foreground">
                  {dueTomorrow > 0 ? `Mai có ${dueTomorrow} thẻ.` : "Hẹn gặp lại ngày mai!"}
                </span>
              </span>
            )}
          </p>
        )}
        {(due || resume) && (
          <div className="mt-auto flex flex-col gap-2">
            {due && (
              <ActionRow
                href="/tu-vung/on-tap"
                primary
                icon={RotateCcw}
                title="Ôn tập ngay"
                count={`${count(dueToday)} thẻ`}
              />
            )}
            {resume && (
              <ActionRow
                href={learnPath(resume)}
                primary={!due}
                icon={Play}
                title={`Học tiếp: ${resume.topic.name}`}
                detail={`${resume.course.title} ${levelLabel(resume.course.levelScale, resume.level)}`}
                count={`${resume.learnedCount}/${resume.wordCount} từ`}
              />
            )}
          </div>
        )}
      </div>
      <CardStates progress={progress} />
    </section>
  );
}

/** A count as Vietnamese write it: 1.204. */
function count(n: number) {
  return n.toLocaleString("vi-VN");
}

function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}

/** The states of a Card, from just learned to đã thành thạo, deepening in colour. */
const STATES = [
  { key: "learning", label: "Đang học", colour: "bg-primary/30" },
  { key: "reviewing", label: "Đang ôn tập", colour: "bg-primary/65" },
  { key: "mastered", label: "Đã thành thạo", colour: "bg-primary" },
] as const;

/** Trạng thái từ vựng: how many Cards are in each state, as rows and one bar. */
function CardStates({ progress }: { progress: LearnerProgress }) {
  const { cardStates, learnedWordCount } = progress;
  return (
    <div className="flex flex-col gap-4 border-t p-5 sm:p-6 md:border-t-0 md:border-l">
      <h3 className="font-medium">
        Trạng thái từ vựng
      </h3>
      <dl className="flex flex-col gap-2 text-sm">
        {STATES.map(({ key, label, colour }) => (
          <div key={key} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", colour)} />
            <dt className="flex-1">{label}</dt>
            <dd className="font-medium tabular-nums">{count(cardStates[key])}</dd>
          </div>
        ))}
      </dl>
      {learnedWordCount > 0 && (
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {STATES.map(({ key, colour }) =>
            cardStates[key] > 0 ? (
              <div
                key={key}
                className={colour}
                style={{ width: `${(cardStates[key] / learnedWordCount) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      )}
      <p className="mt-auto flex items-center justify-between border-t pt-3 text-sm">
        <span className="text-muted-foreground">Tổng số thẻ</span>
        <span className="font-semibold tabular-nums">{count(learnedWordCount)}</span>
      </p>
    </div>
  );
}

/**
 * A full-width way onward at the foot of Thống kê học tập: Ôn tập when
 * Cards are due, and the Deck the Learner is part way through. The one
 * to do first today is primary; both share one shape so they stack evenly.
 */
export function ActionRow({
  href,
  primary,
  icon: Icon,
  title,
  detail,
  count,
}: {
  href: string;
  primary: boolean;
  icon: LucideIcon;
  title: string;
  detail?: string;
  count: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-12 min-w-0 items-center gap-3 rounded-xl px-4 py-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        primary
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "ring-1 ring-foreground/10 hover:bg-muted/60",
      )}
    >
      <Icon aria-hidden className={cn("size-4 shrink-0", !primary && "text-primary")} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{title}</span>
        {detail && (
          // Set apart by space, not a middle dot (DESIGN.md).
          <span className={cn("ms-2", !primary && "text-muted-foreground")}>{detail}</span>
        )}
      </span>
      <span
        className={cn("shrink-0 tabular-nums", !primary && "text-muted-foreground")}
      >
        {count}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 opacity-70" />
    </Link>
  );
}

/** The panel while it loads, as tall as it will be, so nothing below jumps. */
export function TodayPanelSkeleton() {
  return (
    <div className={cn(panel, "md:grid-cols-2")} aria-hidden>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
      <div className="hidden flex-col gap-4 border-l p-5 sm:p-6 md:flex">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-2 w-full" />
      </div>
    </div>
  );
}
