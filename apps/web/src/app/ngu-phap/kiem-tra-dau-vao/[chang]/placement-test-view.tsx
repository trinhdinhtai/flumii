"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, PartyPopper, RotateCcw, Target } from "lucide-react";
import { Message } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PlacementTestCompleted, PlacementTestToDo } from "@flumii/core";
import { PLACEMENT_PASS_PERCENT, rightsToPass } from "@flumii/core/grammar-pass";
import { answerPlacementTestAction } from "../../actions";
import { ExerciseSession } from "../../exercise-session";

const BACK_HREF = "/ngu-phap";

/** A Placement Test: its exercises one at a time, then whether it passes and which lessons to learn. */
export function PlacementTestView({ run }: { run: PlacementTestToDo }) {
  const router = useRouter();
  const [completed, setCompleted] = useState<PlacementTestCompleted | null>(null);
  const [redoing, startRedo] = useTransition();

  return (
    <ExerciseSession
      exercises={run.exercises}
      backHref={BACK_HREF}
      exitLabel="Thoát bài kiểm tra"
      deckName={`Trình độ ${run.level}`}
      modeName="Kiểm tra đầu vào"
      onAnswer={async (exerciseId, answer) => {
        const saved = await answerPlacementTestAction(run.runId, exerciseId, answer);
        if (!saved.ok) return saved;
        const { completed, ...answered } = saved.result;
        if (completed) setCompleted(completed);
        return { ok: true, answered };
      }}
    >
      {/* The last answer completes the test, so there is always how it went by now. */}
      {() => completed && <Summary test={completed} redoing={redoing} onRedo={() => startRedo(() => router.refresh())} />}
    </ExerciseSession>
  );
}

/** How the test went: right of all, whether that passes, the lessons it leaves to learn, and what to do next. */
function Summary({
  test: { right, total, passed, known, toLearn },
  redoing,
  onRedo,
}: {
  test: PlacementTestCompleted;
  redoing: boolean;
  onRedo: () => void;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);
  const verdict = passed
    ? known > 0
      ? `Có ${known} bài được tính là đã biết.`
      : ""
    : `Cần đúng từ ${rightsToPass(total, PLACEMENT_PASS_PERCENT)}/${total} câu (${PLACEMENT_PASS_PERCENT}%) để đạt.`;
  return (
    <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Message
        icon={passed ? <PartyPopper /> : <Target />}
        title={passed ? "Bạn đã đạt bài kiểm tra!" : "Bạn chưa đạt bài kiểm tra"}
        description={`Bạn làm đúng ${right}/${total} câu. ${verdict}`.trim()}
        celebrate={passed}
      >
        {toLearn.length > 0 && (
          <section aria-labelledby="bai-nen-hoc" className="flex w-full max-w-md flex-col gap-2 text-left">
            <h2 id="bai-nen-hoc" className="font-semibold">
              Bài nên học
            </h2>
            <ul className="divide-y divide-foreground/10 overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
              {toLearn.map(({ slug, title }) => (
                <li key={slug}>
                  <Link
                    href={`/ngu-phap/${slug}`}
                    className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                  >
                    <span className="text-pretty">{title}</span>
                    <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Link href={BACK_HREF} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Về lộ trình
          </Link>
          <Button variant="outline" size="lg" className="h-11 px-6" disabled={redoing} onClick={onRedo}>
            <RotateCcw />
            {redoing ? "Đang mở…" : "Làm lại"}
          </Button>
        </div>
      </Message>
    </div>
  );
}
