"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { PartyPopper, RotateCcw, Target } from "lucide-react";
import { Message } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { XpEarned } from "@/components/xp-earned";
import type { GrammarRunCompleted, GrammarRunToDo } from "@flumii/core";
import { GRAMMAR_PASS_PERCENT, isPassingScore, rightsToPass } from "@flumii/core/grammar-pass";
import { answerGrammarExerciseAction } from "../../actions";
import { ExerciseSession } from "../../exercise-session";

/** A Grammar Run: its exercises one at a time, then its score. */
export function GrammarRunView({ run, lesson }: { run: GrammarRunToDo; lesson: { slug: string; title: string } }) {
  const router = useRouter();
  const [completedRun, setCompletedRun] = useState<GrammarRunCompleted | null>(null);
  const [redoing, startRedo] = useTransition();
  const lessonHref = `/ngu-phap/${lesson.slug}`;

  /** The score of the run, from the last answer or, picked up again, from how many answers were `right`. */
  const runOf = (right: number): GrammarRunCompleted => {
    if (completedRun) return completedRun;
    const score = { right, total: run.exercises.length };
    const passed = isPassingScore(score);
    return { ...score, xp: 0, passed, lessonCompleted: passed };
  };

  return (
    <ExerciseSession
      exercises={run.exercises}
      backHref={lessonHref}
      exitLabel="Thoát bài tập"
      deckName={lesson.title}
      modeName="Bài tập"
      onAnswer={async (exerciseId, answer) => {
        const saved = await answerGrammarExerciseAction(run.runId, exerciseId, answer);
        if (!saved.ok) return saved;
        const { completed, ...answered } = saved.result;
        if (completed) setCompletedRun(completed);
        return { ok: true, answered };
      }}
    >
      {(right) => (
        <Summary
          run={runOf(right)}
          lessonHref={lessonHref}
          redoing={redoing}
          onRedo={() => startRedo(() => router.refresh())}
        />
      )}
    </ExerciseSession>
  );
}

/** How the run went: right of all, whether that passes and so completes the lesson, the lá it earned, and what to do next. */
function Summary({
  run: { right, total, xp, passed, lessonCompleted },
  lessonHref,
  redoing,
  onRedo,
}: {
  /** How it went; its lá are 0 when it was completed before this visit. */
  run: GrammarRunCompleted;
  lessonHref: string;
  redoing: boolean;
  onRedo: () => void;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);
  const verdict = passed
    ? `Đã đạt ${GRAMMAR_PASS_PERCENT}%, bài này đã hoàn thành.`
    : lessonCompleted
      ? `Lượt này chưa đạt ${GRAMMAR_PASS_PERCENT}%, nhưng bài này đã hoàn thành từ trước.`
      : `Chưa đạt ${GRAMMAR_PASS_PERCENT}%: cần đúng từ ${rightsToPass(total)}/${total} câu để hoàn thành bài.`;
  return (
    <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Message
        icon={passed ? <PartyPopper /> : <Target />}
        title="Xong lượt luyện tập!"
        description={`Bạn làm đúng ${right}/${total} câu. ${verdict}`}
        celebrate={passed}
      >
        <XpEarned xp={xp} />
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Link href={lessonHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Về bài học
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
