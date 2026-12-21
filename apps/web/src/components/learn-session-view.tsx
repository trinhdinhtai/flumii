"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  PartyPopper,
  Plus,
  SkipForward,
  TriangleAlert,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { useSwipe } from "@/hooks/use-swipe";
import type { Accent, LessonResult, LibraryWord } from "@flumii/core";
import {
  answer,
  currentStep,
  LESSON_SIZE,
  lessonResults,
  lessonSize,
  startLesson,
  MODES,
  type Lesson,
  type LessonMode,
} from "@/lib/lesson";
import {
  AccentContext,
  card,
  LessonResults,
  LessonStep,
  LessonProgress,
  Message,
  SessionHeader,
  WordBack,
  WordFace,
} from "@/components/lesson";
import { playFeedback } from "@/components/feedback-sound";
import {
  finishLessonAction,
  markWordKnownAction,
  skipWordAction,
  unmarkWordKnownAction,
} from "@/app/tu-vung/learn-actions";
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";
import { XpEarned } from "@/components/xp-earned";


/** What the session says of where its Words come from. */
const SOURCES = {
  deck: {
    back: "Về các chủ đề",
    allSorted: "Đã phân loại hết từ của bộ này",
    allLearned: "Bạn đã học mọi từ của bộ này. Hãy chọn một chủ đề khác.",
  },
  list: {
    back: "Về danh sách",
    allSorted: "Đã phân loại hết từ của danh sách này",
    allLearned: "Bạn đã học mọi từ của danh sách này.",
  },
};

/** How the Learner moved past a Word: Học, Để sau, Biết rồi, or Từ tiếp, which saves nothing. */
type Choice = "pick" | "later" | "known" | "pass";

/**
 * A Learn Session: the Learner sorts the Words of a Deck or a Word List into Học, Biết rồi
 * and Để sau, which puts a Word at the end of the queue; once lessonSize
 * Words are picked for Học, a lesson on them
 * starts in the chosen mode, and its end makes them Cards.
 */
export function LearnSessionView({
  mode,
  source,
  deckName,
  backHref,
  words,
  pool,
  newWordsLeftToday,
  overloaded,
  accent,
  lists,
  holding,
  aside,
}: {
  mode: LessonMode;
  /** Whether the Words are a Curated Deck's or a Word List's. */
  source: keyof typeof SOURCES;
  /** The name of the Deck's Topic, or of the Word List. */
  deckName: string;
  /** The page to leave the session for: the Deck's level page, or the list. */
  backHref: string;
  /** The Words still to sort: unsorted ones in order, then those put off. */
  words: LibraryWord[];
  /** Every Word of the Deck or list, for the wrong options in a Quiz. */
  pool: LibraryWord[];
  newWordsLeftToday: number;
  /** Whether so many Cards are due that the Learner should review first. */
  overloaded: boolean;
  accent: Accent;
  /** The Learner's Word Lists, to save the Word shown to. */
  lists: { id: string; name: string }[];
  /** For each Word, the ids of the lists that hold it now. */
  holding: Record<string, string[]>;
  /** Shown at the end of the header row, such as the level's other Decks. */
  aside?: ReactNode;
}) {
  /** The Words still to sort this visit; the first is shown. */
  const [queue, setQueue] = useState(words);
  const [picked, setPicked] = useState<LibraryWord[]>([]);
  const [leftToday, setLeftToday] = useState(newWordsLeftToday);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  /** Answers given so far, so each question gets fresh state. */
  const [answers, setAnswers] = useState(0);
  /** How the lesson just saved went, shown until the Learner goes on. */
  const [finished, setFinished] = useState<{ results: LessonResult[]; xp: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  /** The Word whose meaning the Learner has uncovered; another Word starts covered. */
  const [revealedId, setRevealedId] = useState<string | null>(null);
  /** The Words moved past this visit and how, latest last, for Từ trước to take back. */
  const [history, setHistory] = useState<{ word: LibraryWord; choice: Choice }[]>([]);

  const text = SOURCES[source];
  const word = queue[0] as LibraryWord | undefined;
  const canPick = picked.length < leftToday;
  /** How many Words the coming lesson takes: one or two that would trail it join it. */
  const size = lessonSize(picked.length + queue.length);
  const revealed = word !== undefined && revealedId === word.id;

  function start(lessonWords: LibraryWord[]) {
    setLesson(startLesson(lessonWords.map((w) => w.id), MODES[mode].rounds));
  }

  function pick() {
    if (!word || !canPick || !revealed || pending) return;
    const next = [...picked, word];
    setQueue((q) => q.slice(1));
    setHistory((h) => [...h, { word, choice: "pick" }]);
    if (next.length >= size) start(next);
    else setPicked(next);
  }

  /** Từ tiếp: shows the next Word, this one waiting at the end, with nothing saved. */
  function pass() {
    if (!word || queue.length < 2 || pending) return;
    setQueue(([first, ...rest]) => [...rest, first]);
    setHistory((h) => [...h, { word, choice: "pass" }]);
  }

  /** Từ trước: takes back how the Learner moved past the last Word and shows it again. */
  function back() {
    const last = history.at(-1);
    if (!last || pending) return;
    const { word: previous, choice } = last;
    function show() {
      setHistory((h) => h.slice(0, -1));
      setQueue((q) => [previous, ...q.filter((w) => w.id !== previous.id)]);
      // Học and Biết rồi waited for the meaning, so it stays uncovered.
      if (choice === "pick" || choice === "known") setRevealedId(previous.id);
    }
    setError(null);
    if (choice === "pick") {
      setPicked((p) => p.filter((w) => w.id !== previous.id));
      show();
    } else if (choice === "known") {
      startTransition(async () => {
        try {
          if (await unmarkWordKnownAction(previous.id)) show();
          else {
            setHistory((h) => h.slice(0, -1));
            setError(`Từ “${previous.term}” đã vào lịch ôn tập nên không quay lại được.`);
          }
        } catch {
          setError("Chưa quay lại được từ trước. Hãy thử lại.");
        }
      });
    } else show();
  }

  /**
   * Saves the Learner's Để sau or Biết rồi for the Word, then moves on; a
   * Word put off goes to the end of the queue.
   */
  function saveChoice(choice: "later" | "known") {
    if (!word || pending) return;
    setError(null);
    startTransition(async () => {
      try {
        if (choice === "later") {
          await skipWordAction(word.id);
          setQueue(([first, ...rest]) => [...rest, first]);
        } else {
          await markWordKnownAction(word.id);
          setQueue((q) => q.slice(1));
        }
        setHistory((h) => [...h, { word, choice }]);
      } catch {
        setError("Chưa lưu được lựa chọn của bạn. Hãy thử lại.");
      }
    });
  }

  /** Saves a finished lesson, making its Words the Learner's Cards. */
  function save(done: Lesson) {
    const results = lessonResults(done);
    setError(null);
    startTransition(async () => {
      try {
        const outcome = await finishLessonAction(results);
        setLesson(null);
        setPicked([]);
        // The lesson made its Words Cards: there is no going back past it.
        setHistory([]);
        if (outcome.ok) {
          setLeftToday((l) => l - results.length);
          setFinished({ results, xp: outcome.xp });
          playFeedback("done");
        } else {
          setLeftToday(0);
          setError(outcome.error);
        }
      } catch {
        setError("Chưa lưu được bài học. Hãy thử lại.");
      }
    });
  }

  function onAnswer(correct: boolean) {
    if (!lesson) return;
    const next = answer(lesson, correct);
    setLesson(next);
    setAnswers((n) => n + 1);
    if (!currentStep(next)) save(next);
  }

  const errorAlert = error && (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  const canGoBack = history.length > 0 && !pending;
  const canPass = queue.length > 1 && !pending;
  // Swiping the Word left goes on to the next, right back to the last.
  const swipe = useSwipe<HTMLElement>({
    onLeft: canPass ? pass : undefined,
    onRight: canGoBack ? back : undefined,
  });

  // ← and → move between Words while sorting, as a swipe does on a phone.
  const keys = useRef({ back, pass });
  useEffect(() => {
    keys.current = { back, pass };
  });
  const sorting = lesson === null && finished === null && word !== undefined;
  useEffect(() => {
    if (!sorting) return;
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable], [role=menu]")) return;
      if (e.key === "ArrowLeft") keys.current.back();
      else if (e.key === "ArrowRight") keys.current.pass();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sorting]);

  const backButton = history.length > 0 && (
    <Button variant="ghost" disabled={pending} onClick={back}>
      <ChevronLeft aria-hidden />
      Từ trước
    </Button>
  );

  function frame(progress: ReactNode, body: ReactNode) {
    return (
      <AccentContext value={accent}>
        <SessionHeader
          backHref={backHref}
          lessonUnderWay={lesson !== null}
          modeName={MODES[mode].learnName}
          deckName={deckName}
          aside={aside}
        >
          {progress}
        </SessionHeader>
        {errorAlert}
        {body}
      </AccentContext>
    );
  }

  if (lesson) {
    const step = currentStep(lesson);
    return frame(
      step && <LessonProgress step={step} rounds={lesson.rounds} />,
      step ? (
        <LessonStep key={answers} step={step} words={pool} pending={pending} onAnswer={onAnswer} />
      ) : (
        <Message icon={<PartyPopper />} title="Đang lưu bài học…">
          {error && (
            <Button size="lg" className="h-11 px-6" onClick={() => save(lesson)} disabled={pending}>
              Thử lại
            </Button>
          )}
        </Message>
      ),
    );
  }

  if (finished) {
    const canLearnMore = queue.length > 0 && leftToday > 0;
    const { results, xp } = finished;
    const missed = results.filter((r) => r.missed).length;
    return frame(
      null,
      <Message
        icon={<PartyPopper />}
        title="Xong một bài!"
        celebrate
        description={
          missed > 0
            ? `${results.length} từ mới đã vào lịch ôn tập. ${missed} từ bạn còn nhầm sẽ được nhắc ôn sớm hơn.`
            : `${results.length} từ mới đã vào lịch ôn tập của bạn.`
        }
      >
        <XpEarned xp={xp} />
        <LessonResults results={results} pool={pool} label="Các từ vừa học" />
        <div className="flex flex-wrap justify-center gap-2">
          {canLearnMore && (
            <Button size="lg" className="h-11 px-6" onClick={() => setFinished(null)}>
              Học tiếp
            </Button>
          )}
          <Link
            href={backHref}
            className={buttonVariants({
              variant: canLearnMore ? "outline" : "default",
              size: "lg",
              className: "h-11 px-6",
            })}
          >
            {text.back}
          </Link>
        </div>
      </Message>,
    );
  }

  if (!word) {
    return frame(
      null,
      picked.length > 0 ? (
        <Message
          icon={<Check />}
          title={text.allSorted}
          description={`Bạn đã chọn ${picked.length} từ để học.`}
        >
          <Button size="lg" className="h-11 px-6" onClick={() => start(picked)}>
            Vào bài với {picked.length} từ
          </Button>
          {backButton}
        </Message>
      ) : (
        <Message
          icon={<CircleCheck />}
          title="Không còn từ mới"
          description={text.allLearned}
        >
          <Link href={backHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            {text.back}
          </Link>
          {backButton}
        </Message>
      ),
    );
  }

  return frame(
    <PickProgress picked={picked} size={size} left={queue.length} />,
    <>
      {overloaded && (
        <Alert>
          <TriangleAlert aria-hidden />
          <AlertTitle>Bạn đang có nhiều thẻ đến hạn</AlertTitle>
          <AlertDescription>
            Hãy ôn bớt trước khi nạp thêm để khỏi quá tải. <Link href="/tu-vung/on-tap">Ôn tập ngay</Link>
          </AlertDescription>
        </Alert>
      )}

      {/*
       * Two halves, like the two sides of a card: the Word, then what it
       * means. Equal from a zero basis rather than sized by their content,
       * so the Word sits where the skeleton drew it whatever the meaning's
       * length; a half grows only when its content cannot fit.
       */}
      <section
        aria-live="polite"
        aria-label="Từ cần phân loại"
        className={cn(card, "flex-1 touch-pan-y gap-0 overflow-hidden p-0 sm:p-0")}
        {...swipe}
      >
        <div className="relative flex w-full flex-1 basis-0 flex-col items-center justify-center px-12 py-5 sm:px-14 sm:py-6">
          <div className="absolute top-2 right-2">
            <SaveWordMenu word={word} lists={lists} holding={holding[word.id] ?? []} />
          </div>
          <WordStep side="back" disabled={!canGoBack} onClick={back} />
          <WordStep side="next" disabled={!canPass} onClick={pass} />
          <WordFace word={word} autoPlay />
        </div>
        {/*
         * The meaning stays covered until asked for, so Biết rồi is the
         * Learner's own recall; Học waits for it too, as no lesson round
         * shows the Card before asking.
         */}
        <div className="relative flex w-full flex-1 basis-0 flex-col items-center justify-center border-t px-5 py-5 sm:px-8 sm:py-6">
          {/* Keyed by Word, so the next Word starts covered rather than fading into it. */}
          <div
            key={word.id}
            inert={!revealed}
            className={cn(
              "flex w-full flex-col items-center transition-[filter,opacity] duration-300 motion-reduce:transition-none",
              !revealed && "opacity-40 blur-md select-none",
            )}
          >
            <WordBack word={word} />
          </div>
          {!revealed && (
            <Button
              variant="ghost"
              className="absolute inset-0 h-auto rounded-none text-base text-muted-foreground hover:bg-transparent"
              onClick={() => setRevealedId(word.id)}
            >
              <span className="flex items-center gap-2 rounded-full bg-background px-4 py-2 shadow-sm ring-1 ring-foreground/10">
                <Eye aria-hidden />
                Chạm để xem nghĩa
              </span>
            </Button>
          )}
        </div>
      </section>

      {!canPick && (
        <p className="text-sm text-muted-foreground">
          Hôm nay bạn đã chọn đủ số từ mới tối đa. Bạn vẫn có thể chọn Biết rồi hoặc Để sau.
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 -mb-6 flex flex-col gap-2 bg-background/95 px-4 pt-2 pb-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
        {/*
         * Three weights for three choices: Học, the one that moves on, is
         * solid; Biết rồi a soft tint of it; Để sau, only putting off, a
         * quiet grey.
         */}
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2" role="group" aria-label="Phân loại từ">
          <Button
            variant="secondary"
            className="h-14 text-base text-muted-foreground"
            disabled={pending}
            onClick={() => saveChoice("later")}
          >
            <SkipForward aria-hidden />
            Để sau
          </Button>
          <Button
            variant="ghost"
            className="h-14 bg-primary/10 text-base text-primary hover:bg-primary/15 hover:text-primary disabled:bg-primary/5"
            disabled={pending || !revealed}
            title={revealed ? undefined : "Xem nghĩa trước để chắc bạn biết từ này"}
            onClick={() => saveChoice("known")}
          >
            <Check aria-hidden />
            Biết rồi
          </Button>
          <Button
            className="h-14 text-base"
            disabled={pending || !canPick || !revealed}
            title={revealed ? undefined : "Xem nghĩa trước khi chọn học từ này"}
            onClick={pick}
          >
            <Plus aria-hidden />
            Học
          </Button>
        </div>
        {/* Past today's limit, or with a full lesson waiting on Words that would trail it, the Words picked so far make the lesson. */}
        {(!canPick || picked.length >= LESSON_SIZE) && picked.length > 0 && (
          <Button variant="secondary" disabled={pending} onClick={() => start(picked)}>
            Vào bài ngay với {picked.length} từ
          </Button>
        )}
      </div>
    </>,
  );
}


/** Từ trước or Từ tiếp, at the left or right edge of the Word. */
function WordStep({
  side,
  disabled,
  onClick,
}: {
  side: "back" | "next";
  disabled: boolean;
  onClick: () => void;
}) {
  const label = side === "back" ? "Từ trước" : "Từ tiếp";
  const Icon = side === "back" ? ChevronLeft : ChevronRight;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={cn(
              // Centred by margins: a transform would fight the press that nudges a Button down.
              "absolute inset-y-0 my-auto text-muted-foreground",
              side === "back" ? "left-1" : "right-1",
            )}
          />
        }
      >
        <Icon aria-hidden className="size-6" />
      </TooltipTrigger>
      <TooltipContent>
        {label}
        <Kbd aria-hidden className="pointer-coarse:hidden">
          {side === "back" ? "←" : "→"}
        </Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * The Words picked for the coming lesson, each in one of its `size` slots
 * in the order picked; the slots still empty wait for the next.
 */
function PickProgress({
  picked,
  size,
  left,
}: {
  picked: LibraryWord[];
  size: number;
  left: number;
}) {
  // A lesson that took in trailing Words has more slots than LESSON_SIZE.
  const slots = Math.max(size, picked.length);
  return (
    <div className="flex flex-col gap-2">
      <ol
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
        aria-label="Từ sẽ học"
      >
        {Array.from({ length: slots }, (_, i) => {
          const word = picked[i];
          return word ? (
            <li
              key={word.id}
              lang="en"
              title={word.term}
              className="flex h-8 min-w-0 items-center justify-center rounded-lg bg-primary/10 px-1.5 text-sm font-medium text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300"
            >
              <span className="truncate">{word.term}</span>
            </li>
          ) : (
            <li
              key={`empty-${i}`}
              aria-hidden
              className="h-8 rounded-lg border border-dashed border-foreground/15"
            />
          );
        })}
      </ol>
      <p className="flex justify-between gap-4 text-sm text-muted-foreground tabular-nums">
        <span>
          Đã chọn{" "}
          <span className="font-medium text-foreground">
            {picked.length}/{slots}
          </span>{" "}
          từ để học
        </span>
        <span>Còn {left} từ</span>
      </p>
    </div>
  );
}
