"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Check, PartyPopper, RotateCcw, X } from "lucide-react";
import { Message, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { XpEarned } from "@/components/xp-earned";
import {
  GAP_ANSWER_MAX,
  gapAnswerKey,
  gapParts,
  isGapAnswerBlank,
  type GrammarAnswer,
  type GrammarAnswered,
  type GrammarChoiceAnswered,
  type GrammarGapAnswered,
  type GrammarExerciseToDo,
  type GrammarRunToDo,
  type GrammarRunCompleted,
} from "@/core";
import { cn } from "@/lib/utils";
import { answerGrammarExerciseAction } from "../../actions";

const LETTERS = ["A", "B", "C", "D"];

type ChoiceExercise = Extract<GrammarExerciseToDo, { kind: "choice" }>;
type GapExercise = Extract<GrammarExerciseToDo, { kind: "gap" }>;

/**
 * A Grammar Run: one exercise at a time, from the first not answered. Each
 * is answered once, then shows at once whether it was right, the right
 * answer and why. Once every one is answered, the score.
 */
export function GrammarRunView({ run, lesson }: { run: GrammarRunToDo; lesson: { slug: string; title: string } }) {
  const router = useRouter();
  const [exercises, setExercises] = useState(run.exercises);
  const firstLeft = exercises.findIndex(({ answered }) => !answered);
  // Where the Learner is: the first exercise not answered, until they go on from one they just answered.
  const [at, setAt] = useState(firstLeft === -1 ? exercises.length : firstLeft);
  const [completedRun, setCompletedRun] = useState<GrammarRunCompleted | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [redoing, startRedo] = useTransition();
  const lessonHref = `/ngu-phap/${lesson.slug}`;
  const total = exercises.length;
  const exercise = exercises[at] as GrammarExerciseToDo | undefined;

  const answer = (given: GrammarAnswer) => {
    if (!exercise || exercise.answered || pending) return;
    setError(null);
    startTransition(async () => {
      const saved = await answerGrammarExerciseAction(run.runId, exercise.id, given);
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      const { completed, ...answered } = saved.result;
      setExercises((all) => all.map((other) => (other.id === exercise.id ? withAnswer(other, answered) : other)));
      if (completed) setCompletedRun(completed);
    });
  };
  const next = () => setAt((i) => i + 1);

  if (!exercise) {
    // Every exercise answered: its score, from the last answer or, picked up again, from the answers.
    const right = completedRun?.right ?? exercises.filter(({ answered }) => answered?.right).length;
    return (
      <>
        <SessionHeader backHref={lessonHref} exitLabel="Thoát bài tập" deckName={lesson.title} modeName="Bài tập" />
        <Summary
          right={right}
          total={completedRun?.total ?? total}
          xp={completedRun?.xp ?? 0}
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
      <ExerciseView
        key={exercise.id}
        exercise={exercise}
        number={at + 1}
        total={total}
        pending={pending}
        error={error}
        last={at === total - 1}
        onAnswer={answer}
        onNext={next}
      />
    </>
  );
}

/** `exercise` with how it went, when `answered` is of its kind. */
function withAnswer(exercise: GrammarExerciseToDo, answered: GrammarAnswered): GrammarExerciseToDo {
  if (exercise.kind === "gap" && "given" in answered) return { ...exercise, answered };
  if (exercise.kind === "choice" && "chosen" in answered) return { ...exercise, answered };
  return exercise;
}

/** One exercise: its prompt and how it is answered; once answered, how it went and why. Enter goes on. */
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
  exercise: GrammarExerciseToDo;
  number: number;
  total: number;
  pending: boolean;
  error: string | null;
  last: boolean;
  onAnswer: (answer: GrammarAnswer) => void;
  onNext: () => void;
}) {
  const { answered } = exercise;
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  return (
    <section aria-labelledby="de-bai" className="flex flex-1 flex-col gap-6 pt-4">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          Câu {number}/{total}
          {exercise.kind === "gap" && " · Điền vào chỗ trống"}
        </p>
        <h1 id="de-bai" className="text-2xl font-semibold tracking-tight text-pretty">
          {exercise.kind === "gap" ? <GapPrompt exercise={exercise} /> : exercise.prompt}
        </h1>
      </div>

      {exercise.kind === "choice" ? (
        <ChoiceOptions exercise={exercise} pending={pending} onAnswer={(option) => onAnswer({ kind: "choice", option })} />
      ) : (
        <GapField exercise={exercise} pending={pending} onAnswer={(text) => onAnswer({ kind: "gap", text })} />
      )}

      <div aria-live="polite" className="flex flex-col gap-4">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {exercise.kind === "choice" && exercise.answered && (
          <Feedback answered={exercise.answered}>{choiceVerdict(exercise.answered, exercise.options)}</Feedback>
        )}
        {exercise.kind === "gap" && exercise.answered && (
          <Feedback answered={exercise.answered}>{gapVerdict(exercise.answered)}</Feedback>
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

/** The four options of a multiple choice exercise, as the run shows them. Keys 1–4 choose. */
function ChoiceOptions({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: ChoiceExercise;
  pending: boolean;
  onAnswer: (option: number) => void;
}) {
  const { answered } = exercise;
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
  );
}

/** The prompt of a gap exercise, its gap left open, then filled once answered: with what was typed when right, else the answer. */
function GapPrompt({ exercise }: { exercise: GapExercise }) {
  const parts = gapParts(exercise.prompt);
  if (!parts) return exercise.prompt;
  const { answered } = exercise;
  return (
    <>
      {parts.before}
      {answered ? (
        <span className="rounded-md bg-emerald-500/15 px-1.5 text-emerald-700 dark:text-emerald-400">
          {shownAnswer(answered)}
        </span>
      ) : (
        <>
          <span aria-hidden className="inline-block w-20 border-b-2 border-foreground/40 align-baseline">
            &nbsp;
          </span>
          <span className="sr-only">(chỗ trống)</span>
        </>
      )}
      {parts.after}
    </>
  );
}

/** Where a Learner types what goes in the gap; Enter checks it. */
function GapField({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: GapExercise;
  pending: boolean;
  onAnswer: (text: string) => void;
}) {
  const { answered } = exercise;
  const [text, setText] = useState(answered?.given ?? "");
  const blank = isGapAnswerBlank(text);
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (!blank) onAnswer(text);
      }}
    >
      <Input
        aria-label="Câu trả lời"
        value={text}
        maxLength={GAP_ANSWER_MAX}
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={!!answered || pending}
        placeholder="Gõ từ hoặc cụm từ vào chỗ trống"
        aria-invalid={answered ? !answered.right : undefined}
        onChange={(event) => setText(event.target.value)}
        className={cn(
          "h-11 flex-1 text-base disabled:opacity-100",
          answered?.right && "border-emerald-600 bg-emerald-500/10 dark:border-emerald-500",
          answered && !answered.right && "border-destructive bg-destructive/10 line-through",
        )}
      />
      {!answered && (
        <Button type="submit" size="lg" className="h-11 px-6" disabled={blank || pending}>
          {pending ? "Đang chấm…" : "Kiểm tra"}
        </Button>
      )}
    </form>
  );
}

/** How an answer went, and why. */
function Feedback({ answered, children }: { answered: GrammarAnswered; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-xl px-4 py-3.5",
        answered.right ? "bg-emerald-500/10" : "bg-destructive/10",
      )}
    >
      <p className={cn("font-semibold", answered.right ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
        {children}
      </p>
      <p className="text-pretty">{answered.explanation}</p>
    </div>
  );
}

/** Whether a multiple choice answer was right, and the right option when not. */
function choiceVerdict(answered: GrammarChoiceAnswered, options: string[]): string {
  if (answered.right) return "Chính xác!";
  return `Chưa đúng. Đáp án là ${LETTERS[answered.answer]}: ${options[answered.answer]}`;
}

/** Whether a gap answer was right, with the main answer when not and every other one accepted. */
function gapVerdict(answered: GrammarGapAnswered): string {
  const shown = shownAnswer(answered);
  const others = answered.answers.filter((answer) => answer !== shown);
  const also = others.length > 0 ? ` (cũng đúng: ${others.join(", ")})` : "";
  if (answered.right) return `Chính xác!${also}`;
  return `Chưa đúng. Đáp án là: ${shown}${also}`;
}

/**
 * The accepted answer a gap shows once answered: the one the Learner's
 * answer matched, as the Operator wrote it, else the main one.
 */
function shownAnswer({ given, right, answers }: GrammarGapAnswered): string {
  const key = gapAnswerKey(given);
  return (right && answers.find((answer) => gapAnswerKey(answer) === key)) || answers[0];
}

/** How the run went: right of all, with no pass mark, the lá it earned, and what to do next. */
function Summary({
  right,
  total,
  xp,
  lessonHref,
  redoing,
  onRedo,
}: {
  right: number;
  total: number;
  /** The lá completing the run earned: 0 when it was completed before this visit. */
  xp: number;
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
