import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PartyPopper, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { ReviewCard } from "./review-card";
import { RoundXp } from "./round-xp";
import { UndoButton } from "./undo-button";
import { WaitingScreen } from "./waiting-cards";
import { PageSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";

export const metadata: Metadata = { title: "Ôn tập · Flumii" };

/** `den`: Ôn luôn was chosen, to review the Cards due by then, in epoch milliseconds. */
type Props = { searchParams: Promise<{ den?: string | string[] }> };

export default function ReviewPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Review searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** The `den` of the address as a date; undefined when missing or not one. */
function aheadToOf(den: string | string[] | undefined) {
  const date = new Date(Number(den || NaN));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function Review({ searchParams }: Props) {
  const [{ den }, { learner }] = await Promise.all([searchParams, requireLearner()]);
  const { dueCount, next, waiting, canUndo } = await core.dailyReview(learner.id, {
    aheadTo: aheadToOf(den),
  });

  return (
    <>
      <header className="flex items-center justify-between">
        <Link
          href="/"
          aria-label="Thoát ôn tập"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
        >
          <X />
        </Link>
        <div className="flex items-center gap-2">
          {next && (
            <p className="flex gap-3 text-sm text-muted-foreground tabular-nums">
              <span>Đến hạn: {dueCount}</span>
              {waiting && <span>Chờ ôn lại: {waiting.count}</span>}
            </p>
          )}
          {canUndo && <UndoButton />}
        </div>
      </header>
      {next ? (
        <ReviewCard key={next.wordId} item={next} accent={learner.accent} />
      ) : waiting ? (
        <WaitingScreen
          key={waiting.nextIn}
          count={waiting.count}
          nextIn={waiting.nextIn}
          aheadHref={`/tu-vung/on-tap?den=${waiting.lastDueAt.getTime()}`}
        />
      ) : (
        <Done />
      )}
    </>
  );
}

function Done() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <PartyPopper className="size-12 text-primary" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Xong hôm nay!</h1>
      <RoundXp />
      <p className="max-w-xs text-muted-foreground">
        Bạn đã ôn hết thẻ đến hạn hôm nay. Hẹn gặp lại ngày mai.
      </p>
      <Link href="/" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
        Về trang chủ
      </Link>
    </section>
  );
}
