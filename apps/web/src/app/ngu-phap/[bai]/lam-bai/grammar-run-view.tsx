"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { Check, PartyPopper, RotateCcw, Target, X } from "lucide-react";
import { playFeedback, readyFeedback } from "@/components/feedback-sound";
import { isComposing, Message, ProgressMarks, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { XpEarned } from "@/components/xp-earned";
import {
  TYPED_ANSWER_MAX,
  textsAroundGaps,
  gapParts,
  isTypedAnswerBlank,
  matchedAnswer,
  matchedGapAnswer,
  matchedOrder,
  type GrammarAnswer,
  type GrammarAnswered,
  type GrammarChoiceAnswered,
  type GrammarClozeAnswered,
  type GrammarJudgeAnswered,
  type GrammarMatchingAnswered,
  type GrammarTypedAnswered,
  type GrammarOrderAnswered,
  type GrammarExerciseToDo,
  type GrammarRunToDo,
  type GrammarRunCompleted,
} from "@flumii/core";
import { GRAMMAR_PASS_PERCENT, isPassingScore, rightsToPass } from "@flumii/core/grammar-pass";
import { cn } from "@/lib/utils";
import { answerGrammarExerciseAction } from "../../actions";
import { EXERCISE_KIND_LABELS } from "../../exercise-kinds";

const LETTERS = ["A", "B", "C", "D"];

type ChoiceExercise = Extract<GrammarExerciseToDo, { kind: "choice" }>;
type GapExercise = Extract<GrammarExerciseToDo, { kind: "gap" }>;
type SentenceExercise = Extract<GrammarExerciseToDo, { kind: "correction" | "rewrite" }>;
type OrderExercise = Extract<GrammarExerciseToDo, { kind: "order" }>;
type ClozeExercise = Extract<GrammarExerciseToDo, { kind: "cloze" }>;
type JudgeExercise = Extract<GrammarExerciseToDo, { kind: "judge" }>;
type MatchingExercise = Extract<GrammarExerciseToDo, { kind: "matching" }>;

/**
 * A Grammar Run: one exercise at a time, from the first not answered. Each
 * is answered once, checked only when the Learner says so, then shows and
 * sounds at once whether it was right, with the right answer and why. Once
 * every one is answered, the score.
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
    readyFeedback();
    startTransition(async () => {
      const saved = await answerGrammarExerciseAction(run.runId, exercise.id, given);
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      const { completed, ...answered } = saved.result;
      playFeedback(answered.right ? "right" : "wrong");
      setExercises((all) => all.map((other) => (other.id === exercise.id ? withAnswer(other, answered) : other)));
      if (completed) setCompletedRun(completed);
    });
  };
  const next = () => setAt((i) => i + 1);

  if (!exercise) {
    // Every exercise answered: its score, from the last answer or, picked up again, from the answers.
    const score = { right: exercises.filter(({ answered }) => answered?.right).length, total };
    const passed = isPassingScore(score);
    return (
      <>
        <SessionHeader backHref={lessonHref} exitLabel="Thoát bài tập" deckName={lesson.title} modeName="Bài tập" />
        <Summary
          run={completedRun ?? { ...score, xp: 0, passed, lessonCompleted: passed }}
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
        <ProgressMarks
          total={total}
          done={at + Number(!!exercise.answered)}
          current={at}
          label={`Bài tập: câu ${at + 1}/${total}`}
        />
      </SessionHeader>
      <ExerciseView
        key={exercise.id}
        exercise={exercise}
        pending={pending}
        error={error}
        last={at === total - 1}
        onAnswer={answer}
        onNext={next}
      />
    </>
  );
}

/** Whether `exercise` is answered by typing a whole sentence. */
function isSentence(exercise: GrammarExerciseToDo): exercise is SentenceExercise {
  return exercise.kind === "correction" || exercise.kind === "rewrite";
}

/** `exercise` with how it went, when `answered` is of its kind. */
function withAnswer(exercise: GrammarExerciseToDo, answered: GrammarAnswered): GrammarExerciseToDo {
  if (exercise.kind === "order" && "orders" in answered) return { ...exercise, answered };
  if ((exercise.kind === "gap" || isSentence(exercise)) && "answers" in answered) return { ...exercise, answered };
  if (exercise.kind === "cloze" && "gaps" in answered) return { ...exercise, answered };
  if (exercise.kind === "judge" && "judged" in answered) return { ...exercise, answered };
  if (exercise.kind === "matching" && "pairs" in answered) return { ...exercise, answered };
  if (exercise.kind === "choice" && "chosen" in answered) return { ...exercise, answered };
  return exercise;
}

/** One exercise: its prompt and how it is answered; once answered, how it went and why. Enter goes on. */
function ExerciseView({
  exercise,
  pending,
  error,
  last,
  onAnswer,
  onNext,
}: {
  exercise: GrammarExerciseToDo;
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
        <p className="text-sm text-muted-foreground">{EXERCISE_KIND_LABELS[exercise.kind]}</p>
        <h1 id="de-bai" className="text-2xl font-semibold tracking-tight text-pretty">
          {exercise.kind === "cloze" ? (
            // The text itself is below, with its gaps to type in.
            "Điền vào các chỗ trống trong đoạn văn."
          ) : (
            <Prompt
              text={exercise.prompt}
              filled={exercise.kind === "gap" && exercise.answered ? shownAnswer(exercise.answered, exercise.prompt) : null}
            />
          )}
        </h1>
        {exercise.kind === "judge" && (
          <p id="yeu-cau" className="text-pretty">
            Câu này đúng hay sai? Nếu sai, hãy viết lại cả câu cho đúng.
          </p>
        )}
        {isSentence(exercise) && (
          <p id="yeu-cau" className="text-pretty">
            {exercise.kind === "rewrite" ? (
              <>
                <span className="font-medium">Yêu cầu:</span> {exercise.instruction}
              </>
            ) : (
              "Câu này có lỗi. Hãy viết lại cả câu cho đúng."
            )}
          </p>
        )}
      </div>

      {exercise.kind === "choice" && (
        <ChoiceOptions exercise={exercise} pending={pending} onAnswer={(option) => onAnswer({ kind: "choice", option })} />
      )}
      {exercise.kind === "gap" && (
        <GapField exercise={exercise} pending={pending} onAnswer={(text) => onAnswer({ kind: "gap", text })} />
      )}
      {isSentence(exercise) && (
        <SentenceField
          exercise={exercise}
          pending={pending}
          onAnswer={(text) => onAnswer({ kind: exercise.kind, text })}
        />
      )}
      {exercise.kind === "order" && (
        <OrderBoard exercise={exercise} pending={pending} onAnswer={(pieces) => onAnswer({ kind: "order", pieces })} />
      )}
      {exercise.kind === "cloze" && (
        <ClozeFields exercise={exercise} pending={pending} onAnswer={(texts) => onAnswer({ kind: "cloze", texts })} />
      )}
      {exercise.kind === "judge" && <JudgeForm exercise={exercise} pending={pending} onAnswer={onAnswer} />}
      {exercise.kind === "matching" && !exercise.answered && (
        <MatchingBoard exercise={exercise} pending={pending} onAnswer={(matches) => onAnswer({ kind: "matching", matches })} />
      )}

      <div aria-live="polite" className="flex flex-col gap-4">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {exercise.kind === "choice" && exercise.answered && (
          <Feedback answered={exercise.answered}>{choiceVerdict(exercise.answered, exercise.options)}</Feedback>
        )}
        {exercise.kind === "gap" && exercise.answered && (
          <Feedback answered={exercise.answered}>{gapVerdict(exercise.answered, exercise.prompt)}</Feedback>
        )}
        {isSentence(exercise) && exercise.answered && (
          <Feedback answered={exercise.answered}>{sentenceVerdict(exercise.answered)}</Feedback>
        )}
        {exercise.kind === "order" && exercise.answered && (
          <Feedback answered={exercise.answered}>{orderVerdict(exercise.answered, exercise.end)}</Feedback>
        )}
        {exercise.kind === "cloze" && exercise.answered && (
          <Feedback answered={exercise.answered} details={<GapResults answered={exercise.answered} />}>
            {clozeVerdict(exercise.answered)}
          </Feedback>
        )}
        {exercise.kind === "judge" && exercise.answered && (
          <Feedback answered={exercise.answered}>{judgeVerdict(exercise.answered)}</Feedback>
        )}
        {exercise.kind === "matching" && exercise.answered && (
          <Feedback answered={exercise.answered} details={<PairResults answered={exercise.answered} />}>
            {matchingVerdict(exercise.answered)}
          </Feedback>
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

/**
 * Checks the answer when Enter is pressed, wherever the focus is, but on a
 * control that does something else with it. Off while `check` is null.
 */
function useEnterToCheck(check: (() => void) | null) {
  useEffect(() => {
    if (!check) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.repeat || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // On the option chosen, as after a click, Enter would only choose it again.
      const other = event.target instanceof Element && event.target.closest("a, input, textarea, button:enabled:not([aria-pressed=true])");
      if (other) return;
      event.preventDefault();
      check();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [check]);
}

/** Keys 1 to `count` pick that option of `list`, from 0, but while a text is being typed. */
function useNumberKeys(list: RefObject<HTMLElement | null>, count: number, locked: boolean, pick: (option: number) => void) {
  useEffect(() => {
    if (locked) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea")) return;
      const option = Number(event.key) - 1;
      if (!Number.isInteger(option) || option < 0 || option >= count) return;
      // Else a field the pick opens and focuses would get the number typed in it.
      event.preventDefault();
      pick(option);
      // The focus goes along: left on another option, Enter would choose that one.
      list.current?.querySelectorAll("button")[option]?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list, count, locked, pick]);
}

/** The button that checks an answer, in the form that gives it. */
function CheckButton({ ready, pending }: { ready: boolean; pending: boolean }) {
  return (
    <Button type="submit" size="lg" className="h-11 px-6" disabled={!ready || pending}>
      {pending ? "Đang chấm…" : "Kiểm tra"}
    </Button>
  );
}

/** The four options of a multiple choice exercise, as the run shows them. A tap or keys 1–4 choose, Enter checks. */
function ChoiceOptions({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: ChoiceExercise;
  pending: boolean;
  onAnswer: (option: number) => void;
}) {
  const { answered, options } = exercise;
  const [picked, setPicked] = useState<number | null>(null);
  const chosen = answered ? answered.chosen : picked;
  const locked = !!answered || pending;
  const list = useRef<HTMLUListElement>(null);
  useNumberKeys(list, options.length, locked, setPicked);
  const check = picked === null || locked ? null : () => onAnswer(picked);
  useEnterToCheck(check);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        check?.();
      }}
    >
      <ul ref={list} className="flex flex-col gap-2.5" aria-label="Các lựa chọn">
        {options.map((option, i) => (
          <li key={i}>
            <OptionButton
              mark={LETTERS[i]}
              chosen={chosen === i}
              answer={answered ? answered.answer === i : null}
              locked={locked}
              onPick={() => setPicked(i)}
            >
              {option}
            </OptionButton>
          </li>
        ))}
      </ul>
      {!answered && (
        <div className="flex justify-end">
          <CheckButton ready={picked !== null} pending={pending} />
        </div>
      )}
    </form>
  );
}

/** One option to pick, after its `mark`. `answer` tells whether it is the right one; null until answered. */
function OptionButton({
  mark,
  chosen,
  answer,
  locked,
  onPick,
  children,
}: {
  mark: string;
  chosen: boolean;
  answer: boolean | null;
  locked: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  const isPicked = answer === null && chosen;
  const isWrongChoice = answer === false && chosen;
  return (
    <Button
      type="button"
      variant="outline"
      disabled={locked}
      aria-pressed={chosen}
      onClick={onPick}
      className={cn(
        "h-auto w-full justify-start gap-4 rounded-xl px-4 py-3.5 text-left text-base font-normal whitespace-normal disabled:opacity-100",
        answer === false && !chosen && "disabled:opacity-60",
        isPicked && "border-primary bg-primary/10 dark:border-primary dark:bg-primary/10",
        answer && "border-emerald-600 bg-emerald-500/10 dark:border-emerald-500 dark:bg-emerald-500/10",
        isWrongChoice && "border-destructive bg-destructive/10 dark:border-destructive dark:bg-destructive/10",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-medium text-muted-foreground",
          isPicked && "bg-primary text-primary-foreground",
          answer && "bg-emerald-600 text-white dark:bg-emerald-500",
          isWrongChoice && "bg-destructive text-white",
        )}
      >
        {answer ? <Check className="size-4" /> : isWrongChoice ? <X className="size-4" /> : mark}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {answer && <span className="sr-only">(đáp án đúng)</span>}
      {isWrongChoice && <span className="sr-only">(bạn chọn, chưa đúng)</span>}
    </Button>
  );
}

/**
 * A prompt, its gap a plain line of one length, so it does not hint at how
 * many letters go in it; a gap exercise's is `filled` once answered, with
 * what was typed when right, else the answer.
 */
function Prompt({ text, filled }: { text: string; filled: string | null }) {
  const parts = gapParts(text);
  if (!parts) return text;
  return (
    <>
      {parts.before}
      {filled !== null ? (
        <span className="rounded-md bg-emerald-500/15 px-1.5 text-emerald-700 dark:text-emerald-400">{filled}</span>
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
  const blank = isTypedAnswerBlank(text);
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
        maxLength={TYPED_ANSWER_MAX}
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
      {!answered && <CheckButton ready={!blank} pending={pending} />}
    </form>
  );
}

/** Where a Learner types a whole sentence, on as many lines as it takes; Enter checks it. */
function SentenceField({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: SentenceExercise;
  pending: boolean;
  onAnswer: (text: string) => void;
}) {
  const { answered } = exercise;
  const [text, setText] = useState(answered?.given ?? "");
  const blank = isTypedAnswerBlank(text);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!blank) onAnswer(text);
      }}
    >
      <SentenceInput
        label="Câu của bạn"
        text={text}
        right={answered ? answered.right : null}
        disabled={!!answered || pending}
        onChange={setText}
      />
      {!answered && (
        <div className="flex justify-end">
          <CheckButton ready={!blank} pending={pending} />
        </div>
      )}
    </form>
  );
}

/** The field a whole sentence is typed in, focused once shown; Enter submits its form. `right` tells how the sentence went; null while it is not told. */
function SentenceInput({
  label,
  text,
  right,
  disabled,
  onChange,
}: {
  label: string;
  text: string;
  right: boolean | null;
  disabled: boolean;
  onChange: (text: string) => void;
}) {
  return (
    <Textarea
      aria-label={label}
      aria-describedby="yeu-cau"
      value={text}
      rows={2}
      maxLength={TYPED_ANSWER_MAX}
      autoFocus
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      disabled={disabled}
      placeholder="Gõ cả câu vào đây"
      aria-invalid={right === null ? undefined : !right}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        // While composing, as with a Vietnamese keyboard, Enter only ends the word.
        if (event.key !== "Enter" || isComposing(event.nativeEvent)) return;
        event.preventDefault();
        if (!event.repeat) event.currentTarget.form?.requestSubmit();
      }}
      className={cn(
        "resize-none text-base disabled:opacity-100 md:text-base",
        right === true && "border-emerald-600 bg-emerald-500/10 dark:border-emerald-500",
        right === false && "border-destructive bg-destructive/10 line-through",
      )}
    />
  );
}

/** The two ways to judge a sentence, in the order they are shown. */
const JUDGEMENTS = [
  { correct: true, label: "Đúng" },
  { correct: false, label: "Sai" },
];

/**
 * Where a Learner judges a sentence: a tap or keys 1 and 2 pick "Đúng" or
 * "Sai", and "Sai" opens the field to write it right in. Enter checks,
 * once there is a correction to check when they picked "Sai".
 */
function JudgeForm({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: JudgeExercise;
  pending: boolean;
  onAnswer: (answer: GrammarAnswer) => void;
}) {
  const { answered } = exercise;
  // As an index into JUDGEMENTS.
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState(answered?.given ?? "");
  const judged = answered ? answered.judged : picked === null ? null : JUDGEMENTS[picked].correct;
  const locked = !!answered || pending;
  const list = useRef<HTMLUListElement>(null);
  useNumberKeys(list, JUDGEMENTS.length, locked, setPicked);
  const ready = judged === true || (judged === false && !isTypedAnswerBlank(text));
  const check =
    ready && !locked ? () => onAnswer(judged ? { kind: "judge", judged } : { kind: "judge", judged: false, text }) : null;
  useEnterToCheck(check);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        check?.();
      }}
    >
      <ul ref={list} className="grid grid-cols-2 gap-2.5" aria-label="Câu này đúng hay sai">
        {JUDGEMENTS.map(({ correct, label }, i) => (
          <li key={label}>
            <OptionButton
              mark={String(i + 1)}
              chosen={judged === correct}
              answer={answered ? answered.correct === correct : null}
              locked={locked}
              onPick={() => setPicked(i)}
            >
              {label}
            </OptionButton>
          </li>
        ))}
      </ul>
      {judged === false && (
        <SentenceInput
          label="Câu sửa lại của bạn"
          text={text}
          // A correct sentence had nothing to correct, so what was typed is neither right nor wrong.
          right={answered && !answered.correct ? answered.right : null}
          disabled={locked}
          onChange={setText}
        />
      )}
      {!answered && (
        <div className="flex justify-end">
          <CheckButton ready={ready} pending={pending} />
        </div>
      )}
    </form>
  );
}

/**
 * Where a Learner puts the pieces of a word order exercise in order: a tap
 * on a piece below puts it at the end of the sentence, a tap on one in the
 * sentence takes it out again. The punctuation ending it is in place
 * already. Checked once every piece is in, with the button or Enter.
 */
function OrderBoard({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: OrderExercise;
  pending: boolean;
  onAnswer: (pieces: number[]) => void;
}) {
  const { answered, pieces, end } = exercise;
  // The pieces in the sentence, as indexes into `pieces`.
  const [placed, setPlaced] = useState<number[]>([]);
  const done = placed.length === pieces.length;
  const locked = !!answered || pending;
  const sentence = answered ? answered.given : placed.map((i) => pieces[i]);
  const check = done && !locked ? () => onAnswer(placed) : null;
  useEnterToCheck(check);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        check?.();
      }}
    >
      <div
        className={cn(
          "flex min-h-16 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed px-3 py-3",
          answered?.right && "border-solid border-emerald-600 bg-emerald-500/10 dark:border-emerald-500",
          answered && !answered.right && "border-solid border-destructive bg-destructive/10",
        )}
      >
        {sentence.length === 0 && (
          <p className="text-sm text-muted-foreground">Chạm vào các mảnh từ bên dưới để xếp thành câu.</p>
        )}
        <ol className="contents" aria-label="Câu của bạn">
          {sentence.map((text, at) => (
            <li key={answered ? at : placed[at]}>
              <Button
                type="button"
                variant="secondary"
                disabled={locked}
                aria-label={`Bỏ "${text}" ra khỏi câu`}
                onClick={() => setPlaced((all) => all.filter((_, j) => j !== at))}
                className="h-auto min-h-10 px-3 py-2 text-left text-base font-normal whitespace-normal disabled:opacity-100"
              >
                {text}
              </Button>
            </li>
          ))}
        </ol>
        {end && (
          <span className="text-lg font-medium">
            {end}
          </span>
        )}
      </div>

      {!answered && (
        <>
          <ul className="flex flex-wrap gap-2" aria-label="Các mảnh từ">
            {pieces.map((text, i) => {
              const used = placed.includes(i);
              return (
                <li key={i}>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={used || locked}
                    aria-hidden={used || undefined}
                    tabIndex={used ? -1 : undefined}
                    onClick={() => setPlaced((all) => [...all, i])}
                    className={cn(
                      "h-auto min-h-10 px-3 py-2 text-left text-base font-normal whitespace-normal",
                      used && "disabled:opacity-0",
                    )}
                  >
                    {text}
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="flex justify-end">
            <CheckButton ready={done} pending={pending} />
          </div>
        </>
      )}
    </form>
  );
}

/** A half of a matching exercise, as an index into those on its side. */
type Half = { side: "left" | "right"; at: number };

/**
 * Where a Learner puts the halves of a matching exercise together: a tap on
 * a half chooses it, then a tap on one across matches the two, whatever
 * either was matched with. A tap on a matched half alone parts it again.
 * The halves of a pair have the same number. Once every half is matched the
 * focus goes to the button that checks, so Enter does, while on a half it
 * parts the pair; once answered, PairResults takes its place.
 */
function MatchingBoard({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: MatchingExercise;
  pending: boolean;
  onAnswer: (matches: number[]) => void;
}) {
  const { lefts, rights } = exercise;
  // For each left half, the right one matched with it.
  const [matches, setMatches] = useState<(number | null)[]>(() => lefts.map(() => null));
  const [chosen, setChosen] = useState<Half | null>(null);
  const done = matches.filter((match) => match !== null);
  const ready = done.length === lefts.length;
  const check = ready && !pending ? () => onAnswer(done) : null;
  useEnterToCheck(check);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (ready) form.current?.querySelector<HTMLButtonElement>("button[type=submit]")?.focus();
  }, [ready]);

  const tap = ({ side, at }: Half) => {
    const matched = side === "left" ? matches[at] !== null : matches.includes(at);
    if (chosen && chosen.side !== side) {
      const [left, right] = side === "left" ? [at, chosen.at] : [chosen.at, at];
      setMatches((all) => all.map((match, i) => (i === left ? right : match === right ? null : match)));
      setChosen(null);
    } else if (matched) {
      setMatches((all) => all.map((match, i) => ((side === "left" ? i : match) === at ? null : match)));
      setChosen(null);
    } else {
      setChosen(chosen?.at === at ? null : { side, at });
    }
  };

  const column = (side: Half["side"], label: string, texts: string[]) => (
    <ul className="flex min-w-0 flex-col gap-2.5" aria-label={label}>
      {texts.map((text, at) => {
        const left = side === "left" ? at : matches.indexOf(at);
        const partner = side === "left" ? matches[at] : left === -1 ? null : left;
        const isChosen = chosen?.side === side && chosen.at === at;
        return (
          <li key={at} className="flex flex-1">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              aria-pressed={isChosen}
              onClick={() => tap({ side, at })}
              className={cn(
                "h-auto min-h-12 w-full justify-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-base font-normal whitespace-normal disabled:opacity-100",
                partner !== null && "border-primary/50 bg-primary/5 dark:border-primary/50 dark:bg-primary/5",
                isChosen && "border-primary bg-primary/10 ring-2 ring-primary/40 dark:border-primary dark:bg-primary/10",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-medium text-muted-foreground tabular-nums",
                  partner !== null && "bg-primary text-primary-foreground",
                )}
              >
                {left === -1 ? "" : left + 1}
              </span>
              <span className="min-w-0 flex-1 wrap-break-word">{text}</span>
              {partner !== null && (
                <span className="sr-only">{`(đã ghép với "${(side === "left" ? rights : lefts)[partner]}")`}</span>
              )}
            </Button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <form
      ref={form}
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        check?.();
      }}
    >
      <p className="text-sm text-muted-foreground">
        Chọn một vế rồi chọn vế đi với nó ở cột bên kia. Chọn lại vế đã ghép để bỏ ghép.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {column("left", "Vế trái", lefts)}
        {column("right", "Vế phải", rights)}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
          Đã ghép {done.length}/{lefts.length} cặp
        </p>
        <CheckButton ready={ready} pending={pending} />
      </div>
    </form>
  );
}

/** How each pair a Learner matched went: the two halves, and the right one that goes with the left when wrong. */
function PairResults({ answered }: { answered: GrammarMatchingAnswered }) {
  return (
    <ol className="flex flex-col gap-2" aria-label="Kết quả từng cặp">
      {answered.pairs.map(({ left, given, right, answer }, i) => (
        <ResultItem key={i} right={right}>
          <span className="sr-only">{right ? "Đúng: " : "Chưa đúng, bạn ghép: "}</span>
          {left} <span className={cn(right ? "font-medium" : "text-destructive line-through")}>{given}</span>
          {!right && (
            <span className="block">
              Cặp đúng: {left} <span className="font-medium">{answer}</span>
            </span>
          )}
        </ResultItem>
      ))}
    </ol>
  );
}

/**
 * The text of a cloze exercise, each gap a numbered field in its place.
 * Enter goes to the next gap still blank, and checks once there is none.
 * Once answered, each gap shows what was typed and, when wrong, the answer.
 */
function ClozeFields({
  exercise,
  pending,
  onAnswer,
}: {
  exercise: ClozeExercise;
  pending: boolean;
  onAnswer: (texts: string[]) => void;
}) {
  const { answered } = exercise;
  const parts = textsAroundGaps(exercise.prompt);
  const [texts, setTexts] = useState(() => parts.slice(1).map(() => ""));
  const ready = !texts.some(isTypedAnswerBlank);
  const form = useRef<HTMLFormElement>(null);

  const onEnter = (event: ReactKeyboardEvent, from: number) => {
    if (event.key !== "Enter" || isComposing(event.nativeEvent) || ready) return;
    event.preventDefault();
    // The next one after `from`, else the first from the start of the text.
    const blank = texts.flatMap((text, i) => (isTypedAnswerBlank(text) ? [i] : []));
    const next = blank.find((i) => i > from) ?? blank[0];
    form.current?.querySelectorAll("input")[next]?.focus();
  };

  return (
    <form
      ref={form}
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !answered && !pending) onAnswer(texts);
      }}
    >
      <p className={cn("text-lg wrap-break-word", answered ? "leading-10" : "leading-[3.25rem]")}>
        {parts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 &&
              (answered ? (
                <AnsweredGap number={i} gap={answered.gaps[i - 1]} />
              ) : (
                <span className="inline-flex items-center gap-1 align-middle">
                  <GapNumber number={i} />
                  <Input
                    aria-label={`Chỗ trống ${i}`}
                    value={texts[i - 1]}
                    maxLength={TYPED_ANSWER_MAX}
                    autoFocus={i === 1}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={i < parts.length - 1 ? "next" : "done"}
                    disabled={pending}
                    onChange={(event) => setTexts((all) => all.with(i - 1, event.target.value))}
                    onKeyDown={(event) => onEnter(event, i - 1)}
                    className="h-11 w-36 text-base disabled:opacity-100"
                  />
                </span>
              ))}
            {part}
          </Fragment>
        ))}
      </p>
      {!answered && (
        <div className="flex justify-end">
          <CheckButton ready={ready} pending={pending} />
        </div>
      )}
    </form>
  );
}

/** The number a gap of a text goes by, from 1. */
function GapNumber({ number }: { number: number }) {
  return (
    <span aria-hidden className="text-sm font-medium text-muted-foreground tabular-nums">
      {number}
    </span>
  );
}

type ClozeGap = GrammarClozeAnswered["gaps"][number];

/** A gap of a text once answered: what was typed in it, struck out before the answer when wrong. */
function AnsweredGap({ number, gap }: { number: number; gap: ClozeGap }) {
  return (
    <>
      <GapNumber number={number} />{" "}
      <span className="sr-only">{`(chỗ trống ${number}, ${gap.right ? "đúng" : "chưa đúng, bạn điền"}) `}</span>
      {!gap.right && (
        <>
          <span className="rounded-md bg-destructive/10 box-decoration-clone px-1.5 py-1 text-destructive line-through">{gap.given}</span>{" "}
          <span className="sr-only">, đáp án là </span>
        </>
      )}
      <span className="rounded-md bg-emerald-500/15 box-decoration-clone px-1.5 py-1 text-emerald-700 dark:text-emerald-400">
        {shownGapAnswer(gap)}
      </span>
    </>
  );
}

/** How each gap of a text went, by its number, with the answer and every other one accepted. */
function GapResults({ answered }: { answered: GrammarClozeAnswered }) {
  return (
    <ol className="flex flex-col gap-1.5" aria-label="Kết quả từng chỗ trống">
      {answered.gaps.map((gap, i) => {
        const shown = shownGapAnswer(gap);
        const others = gap.answers.filter((answer) => answer !== shown);
        return (
          <ResultItem key={i} right={gap.right}>
            {`Chỗ ${i + 1}: ${gap.right ? "đúng" : "chưa đúng"}, đáp án là `}
            <span className="font-medium">{shown}</span>
            {others.length > 0 && ` (cũng đúng: ${others.join(", ")})`}
          </ResultItem>
        );
      })}
    </ol>
  );
}

/** How one part of an answer went, marked right or wrong. */
function ResultItem({ right, children }: { right: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {right ? (
        <Check aria-hidden className="mt-1 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
      ) : (
        <X aria-hidden className="mt-1 size-4 shrink-0 text-destructive" />
      )}
      <span className="min-w-0 wrap-break-word">{children}</span>
    </li>
  );
}

/** How an answer went, with any `details` of its parts, and why. */
function Feedback({
  answered,
  details,
  children,
}: {
  answered: GrammarAnswered;
  details?: ReactNode;
  children: ReactNode;
}) {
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
      {details}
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
function gapVerdict(answered: GrammarTypedAnswered, prompt: string): string {
  const shown = shownAnswer(answered, prompt);
  const others = answered.answers.filter((answer) => answer !== shown);
  const also = others.length > 0 ? ` (cũng đúng: ${others.join(", ")})` : "";
  if (answered.right) return `Chính xác!${also}`;
  return `Chưa đúng. Đáp án là: ${shown}${also}`;
}

/** Whether a sentence typed in full was right, and the right ones. */
function sentenceVerdict({ given, right, answers }: GrammarTypedAnswered): string {
  return `${right ? "Chính xác!" : "Chưa đúng."} ${rightSentences(answers, right ? given : null)}`;
}

/** Tells the right sentences: the one of `answers` that `matching` reads as, else the main one, then every other one accepted. */
function rightSentences(answers: string[], matching: string | null): string {
  const shown = (matching !== null && matchedAnswer(matching, answers)) || answers[0];
  const others = answers.filter((answer) => answer !== shown);
  const also = others.length > 0 ? ` (cũng đúng: ${others.join("; ")})` : "";
  return `Câu đúng là: ${shown}${also}`;
}

/** Whether a sentence was judged right, told apart from whether its correction was, and the right ones when it is wrong. */
function judgeVerdict({ judged, given, right, correct, corrections }: GrammarJudgeAnswered): string {
  if (correct) return right ? "Chính xác! Câu này đúng." : "Chưa đúng. Câu này đúng, không cần sửa.";
  const sentences = rightSentences(corrections, right ? given : null);
  if (right) return `Chính xác! ${sentences}`;
  if (judged) return `Chưa đúng. Câu này sai. ${sentences}`;
  return `Bạn chọn "Sai" là đúng, nhưng phần sửa chưa đúng. ${sentences}`;
}

/** Whether a sentence put in order was right, with the main right order when not and every other one. */
function orderVerdict(answered: GrammarOrderAnswered, end: string): string {
  const said = (order: string[]) => `${order.join(" ")}${end}`;
  const matched = (answered.right && matchedOrder(answered.given, answered.orders)) || answered.orders[0];
  const others = answered.orders.filter((order) => order !== matched);
  const also = others.length > 0 ? ` (cũng đúng: ${others.map(said).join("; ")})` : "";
  if (answered.right) return `Chính xác!${also}`;
  return `Chưa đúng. Câu đúng là: ${said(matched)}${also}`;
}

/** Whether a text was filled in right, and how many of its gaps were when not. */
function clozeVerdict({ right, gaps }: GrammarClozeAnswered): string {
  if (right) return "Chính xác!";
  return `Chưa đúng: đúng ${gaps.filter((gap) => gap.right).length}/${gaps.length} chỗ trống.`;
}

/** Whether every half was matched right, and how many pairs were when not. */
function matchingVerdict({ right, pairs }: GrammarMatchingAnswered): string {
  if (right) return "Chính xác!";
  return `Chưa đúng: đúng ${pairs.filter((pair) => pair.right).length}/${pairs.length} cặp.`;
}

/** The accepted answer a gap of a text shows once answered: the one typed when right, else the main one. */
function shownGapAnswer({ given, right, answers }: ClozeGap): string {
  return (right && matchedAnswer(given, answers)) || answers[0];
}

/**
 * The accepted answer a gap shows once answered: the one the Learner's
 * answer matched, as the Operator wrote it, else the main one.
 */
function shownAnswer({ given, right, answers }: GrammarTypedAnswered, prompt: string): string {
  return (right && matchedGapAnswer(given, { prompt, answers })) || answers[0];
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
