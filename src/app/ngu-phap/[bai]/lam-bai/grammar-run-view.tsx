"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, PartyPopper, RotateCcw, X } from "lucide-react";
import { Message, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { GrammarExerciseToDo, GrammarRunToDo, GrammarScore } from "@/core";
import { cn } from "@/lib/utils";
import { answerGrammarExerciseAction } from "../../actions";

const LETTERS = ["A", "B", "C", "D"];

/**
 * A Grammar Run: one exercise at a time, from the first not answered. Each
 * is answered once, then shows at once whether it was right, the right
 * option and why. Once every one is answered, the score.
 */
export function GrammarRunView({ run, lesson }: { run: GrammarRunToDo; lesson: { slug: string; title: string } }) {
  const router = useRouter();
  const [exercises, setExercises] = useState(run.exercises);
  const firstLeft = exercises.findIndex(({ answered }) => !answered);
  // Where the Learner is: the first exercise not answered, until they go on from one they just answered.
  const [at, setAt] = useState(firstLeft === -1 ? exercises.length : firstLeft);
  const [score, setScore] = useState<GrammarScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [redoing, startRedo] = useTransition();
  const lessonHref = `/ngu-phap/${lesson.slug}`;
  const total = exercises.length;
  const exercise = exercises[at] as GrammarExerciseToDo | undefined;

  const answer = (option: number) => {
    if (!exercise || exercise.answered || pending) return;
    setError(null);
    startTransition(async () => {
      const saved = await answerGrammarExerciseAction(run.runId, exercise.id, option);
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      const { completed, ...answered } = saved.result;
      setExercises((all) =>
        all.map((other) => (other.id === exercise.id ? ({ ...other, answered } as GrammarExerciseToDo) : other)),
      );
      if (completed) setScore(completed);
    });
  };
  const next = () => setAt((i) => i + 1);

  if (!exercise) {
    // Every exercise answered: its score, from the last answer or, picked up again, from the answers.
    const right = score?.right ?? exercises.filter(({ answered }) => answered?.right).length;
    return (
      <>
        <SessionHeader backHref={lessonHref} exitLabel="Thoát bài tập" deckName={lesson.title} modeName="Bài tập" />
        <Summary
          right={right}
          total={score?.total ?? total}
          lessonHref={lessonHref}
          redoing={redoing}
          onRedo={() => startRedo(() => router.refresh())}
        />
      </>
    );
  }

  return (
    <>
      <SessionHeader
        backHref={lessonHref}
        exitLabel="Thoát bài tập"
        deckName={lesson.title}
        modeName="Bài tập"
      >
        <Progress value={((at + Number(!!exercise.answered)) / total) * 100} aria-label="Tiến độ bài tập" />
      </SessionHeader>
      {/* Gap exercises are not shown yet. */}
      {exercise.kind === "choice" && <ExerciseView
        key={exercise.id}
        exercise={exercise}
        number={at + 1}
        total={total}
        pending={pending}
        error={error}
        last={at === total - 1}
        onAnswer={answer}
        onNext={next}
      />}
    </>
  );
}

/** One exercise: its prompt and four options; once answered, how it went and why. Keys 1–4 choose, Enter goes on. */
function ExerciseView({
  exercise,
  number,
  total,
  pending,
  error,
  last,
  onAnswer,
  onNext,
}: {
  exercise: Extract<GrammarExerciseToDo, { kind: "choice" }>;
  number: number;
  total: number;
  pending: boolean;
  error: string | null;
  last: boolean;
  onAnswer: (option: number) => void;
  onNext: () => void;
}) {
  const { answered } = exercise;
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const option = Number(event.key) - 1;
      if (!answered && option >= 0 && option < exercise.options.length) onAnswer(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answered, exercise.options.length, onAnswer]);

  return (
    <section aria-labelledby="de-bai" className="flex flex-1 flex-col gap-6 pt-4">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          Câu {number}/{total}
        </p>
        <h1 id="de-bai" className="text-2xl font-semibold tracking-tight text-pretty">
          {exercise.prompt}
        </h1>
      </div>

      <ul className="flex flex-col gap-2.5" aria-label="Các lựa chọn">
        {exercise.options.map((option, i) => {
          const isRight = answered?.answer === i;
          const isWrongChoice = answered && answered.chosen === i && !answered.right;
          return (
            <li key={i}>
              <Button
                variant="outline"
                disabled={!!answered || pending}
                aria-pressed={answered ? answered.chosen === i : undefined}
                onClick={() => onAnswer(i)}
                className={cn(
                  "h-auto w-full justify-start gap-4 rounded-xl px-4 py-3.5 text-left text-base font-normal whitespace-normal disabled:opacity-100",
                  answered && !isRight && !isWrongChoice && "disabled:opacity-60",
                  isRight && "border-emerald-600 bg-emerald-500/10 dark:border-emerald-500 dark:bg-emerald-500/10",
                  isWrongChoice && "border-destructive bg-destructive/10 dark:border-destructive dark:bg-destructive/10",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-medium text-muted-foreground",
                    isRight && "bg-emerald-600 text-white dark:bg-emerald-500",
                    isWrongChoice && "bg-destructive text-white",
                  )}
                >
                  {isRight ? <Check className="size-4" /> : isWrongChoice ? <X className="size-4" /> : LETTERS[i]}
                </span>
                <span className="min-w-0 flex-1">{option}</span>
                {isRight && <span className="sr-only">(đáp án đúng)</span>}
                {isWrongChoice && <span className="sr-only">(bạn chọn, chưa đúng)</span>}
              </Button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite" className="flex flex-col gap-4">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {answered && (
          <div
            className={cn(
              "flex flex-col gap-1.5 rounded-xl px-4 py-3.5",
              answered.right ? "bg-emerald-500/10" : "bg-destructive/10",
            )}
          >
            <p
              className={cn(
                "font-semibold",
                answered.right ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
              )}
            >
              {answered.right ? "Chính xác!" : `Chưa đúng. Đáp án là ${LETTERS[answered.answer]}: ${exercise.options[answered.answer]}`}
            </p>
            <p className="text-pretty">{answered.explanation}</p>
          </div>
        )}
      </div>

      {answered && (
        <div className="mt-auto flex justify-end">
          <Button ref={nextRef} size="lg" className="h-11 px-6" onClick={onNext}>
            {last ? "Xem kết quả" : "Câu tiếp theo"}
          </Button>
        </div>
      )}
    </section>
  );
}

/** How the run went: right of all, with no pass mark, and what to do next. */
function Summary({
  right,
  total,
  lessonHref,
  redoing,
  onRedo,
}: {
  right: number;
  total: number;
  lessonHref: string;
  redoing: boolean;
  onRedo: () => void;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);
  return (
    <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Message
        icon={<PartyPopper />}
        title="Xong bài tập!"
        description={`Bạn trả lời đúng ${right}/${total} câu.`}
        celebrate
      >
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
