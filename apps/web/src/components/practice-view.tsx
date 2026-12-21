"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleCheck, PartyPopper } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Accent, LessonResult, LibraryWord } from "@flumii/core";
import {
  answer,
  currentStep,
  lessonSize,
  lessonResults,
  startLesson,
  MODES,
  type Lesson,
  type LessonMode,
} from "@/lib/lesson";
import {
  AccentContext,
  LessonProgress,
  LessonResults,
  LessonStep,
  Message,
  SessionHeader,
} from "@/components/lesson";
import { playFeedback } from "@/components/feedback-sound";

/** What practice says of where its Words come from. */
const SOURCES = {
  deck: {
    back: "Về các chủ đề",
    nothingLearned: "Hãy học các từ của chủ đề này trước, rồi quay lại luyện.",
  },
  list: {
    back: "Về danh sách",
    nothingLearned: "Hãy học các từ của danh sách này trước, rồi quay lại luyện.",
  },
};

/**
 * Luyện lại on a Curated Deck or a Word List: lessons of LESSON_SIZE of its
 * Words in order, the last taking in one or two that would trail it, run
 * as in a Learn Session but saving nothing, so no
 * Card and no review schedule changes.
 */
export function PracticeView({
  mode,
  source,
  deckName,
  backHref,
  words,
  pool,
  accent,
}: {
  mode: LessonMode;
  /** Whether the Words are a Curated Deck's or a Word List's. */
  source: keyof typeof SOURCES;
  /** The name of the Deck's Topic, or of the Word List. */
  deckName: string;
  /** The page to leave for: the Deck's level page, or the list. */
  backHref: string;
  /** The Words to practice, in Deck or list order. */
  words: LibraryWord[];
  /** Every Word of the Deck or list, for the wrong options in a Quiz. */
  pool: LibraryWord[];
  accent: Accent;
}) {
  /** Where in `words` the current lesson starts. */
  const [from, setFrom] = useState(0);
  const [lesson, setLesson] = useState<Lesson | null>(() => lessonFrom(0));
  /** Answers given so far, so each question gets fresh state. */
  const [answers, setAnswers] = useState(0);
  const [finished, setFinished] = useState<LessonResult[] | null>(null);

  /** Where the lesson starting at `start` ends: one or two Words that would trail it join it. */
  function end(start: number) {
    return start + lessonSize(words.length - start);
  }

  function lessonFrom(start: number): Lesson | null {
    const ids = words.slice(start, end(start)).map((w) => w.id);
    return ids.length > 0 ? startLesson(ids, MODES[mode].rounds) : null;
  }

  function begin(start: number) {
    setFrom(start);
    setFinished(null);
    setLesson(lessonFrom(start));
  }

  function onAnswer(correct: boolean) {
    if (!lesson) return;
    const next = answer(lesson, correct);
    setAnswers((n) => n + 1);
    if (currentStep(next)) {
      setLesson(next);
    } else {
      setLesson(null);
      setFinished(lessonResults(next));
      playFeedback("done");
    }
  }

  const text = SOURCES[source];
  const step = lesson && currentStep(lesson);
  const body = step ? (
    <LessonStep key={answers} step={step} words={pool} pending={false} onAnswer={onAnswer} />
  ) : finished ? (
    <Finished
      results={finished}
      pool={pool}
      backHref={backHref}
      backLabel={text.back}
      next={end(from) < words.length ? end(from) : null}
      onContinue={begin}
    />
  ) : (
    <Message
      icon={<CircleCheck />}
      title="Chưa có từ để luyện"
      description={text.nothingLearned}
    >
      <Link href={backHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
        {text.back}
      </Link>
    </Message>
  );

  return (
    <AccentContext value={accent}>
      <SessionHeader
        backHref={backHref}
        exitLabel="Thoát luyện lại"
        lessonUnderWay={lesson !== null}
        modeName={MODES[mode].practiceName}
        deckName={deckName}
      >
        {lesson && step && <LessonProgress step={step} rounds={lesson.rounds} />}
      </SessionHeader>
      {body}
    </AccentContext>
  );
}

/** The end of a practice lesson: how each Word went, and what next. */
function Finished({
  results,
  pool,
  backHref,
  backLabel,
  next,
  onContinue,
}: {
  results: LessonResult[];
  pool: LibraryWord[];
  backHref: string;
  backLabel: string;
  /** Where the next lesson starts, or null after the last Words. */
  next: number | null;
  onContinue: (start: number) => void;
}) {
  const missed = results.filter((r) => r.missed).length;
  return (
    <Message
      icon={<PartyPopper />}
      title="Xong một lượt luyện!"
      celebrate
      description={
        missed > 0
          ? `Bạn còn nhầm ${missed} từ. Lịch ôn tập của bạn không đổi.`
          : "Bạn nhớ hết các từ này. Lịch ôn tập của bạn không đổi."
      }
    >
      <LessonResults results={results} pool={pool} label="Các từ vừa luyện" />
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" className="h-11 px-6" onClick={() => onContinue(next ?? 0)}>
          {next === null ? "Luyện lại từ đầu" : "Luyện tiếp"}
        </Button>
        <Link
          href={backHref}
          className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 px-6" })}
        >
          {backLabel}
        </Link>
      </div>
    </Message>
  );
}
