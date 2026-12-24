"use client";

import Link from "next/link";
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeftRight,
  Check,
  CircleCheck,
  CircleX,
  Keyboard,
  Lightbulb,
  ListChecks,
  PenLine,
  RefreshCcw,
  X,
  type LucideIcon,
} from "lucide-react";
import { ExitLesson } from "@/components/exit-lesson";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { playFeedback } from "@/components/feedback-sound";
import { cn } from "@/lib/utils";
import type { Accent, LessonResult, LibraryWord } from "@flumii/core";
import {
  choices,
  hint,
  matchesTerm,
  type Round,
  type Step,
} from "@/lib/lesson";
import { ACCENTS, Ipa } from "@/app/ipa";
import { sayWord, WordAudioButton } from "@/components/word-audio-button";
import { WordDefinition } from "@/components/word-definition";
import { ExampleBox } from "@/components/word-example";
import { LanguageLines } from "@/components/language-lines";
import { markTerm } from "@/lib/example-term";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";

// Lessons on Words, shared by Học từ mới and Luyện lại.

/** What each round is called. */
const ROUND_NAMES: Record<Round, string> = {
  choice: "Trắc nghiệm",
  reverse: "Trắc nghiệm ngược",
  write: "Viết lại",
  flip: "Lật thẻ",
};

/** Each round's icon, beside its name: pick from a list, the other way round, write, turn over. */
const ROUND_ICONS: Record<Round, LucideIcon> = {
  choice: ListChecks,
  reverse: ArrowLeftRight,
  write: PenLine,
  flip: RefreshCcw,
};

/**
 * What each round asks the Learner to do, above its question. Viết lại has
 * none: its box says it.
 */
const ROUND_PROMPTS: Record<Round, string | null> = {
  choice: "Chọn nghĩa đúng của từ",
  reverse: "Chọn từ đúng để điền vào chỗ trống",
  write: null,
  flip: "Bạn có nhớ nghĩa của từ này?",
};

/** The accent whose IPA the Learner sees, from Cài đặt. */
export const AccentContext = createContext<Accent>("uk");

/** The card a Word, a question or a message sits on. */
export const card =
  "flex flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10 sm:px-8 sm:py-10";

/**
 * Whether a key belongs to a letter a Vietnamese keyboard is still composing.
 * Safari says so of the last one only by the old key code 229.
 */
export function isComposing(event: { isComposing: boolean; keyCode: number }): boolean {
  return event.isComposing || event.keyCode === 229;
}

/** Whether a key was pressed in something that matches `selector`. */
export function inside(event: KeyboardEvent, selector: string): boolean {
  return event.target instanceof Element && event.target.closest(selector) !== null;
}

/**
 * Calls `onKey` for a key pressed in the lesson: not one typed into a box,
 * where only Esc types nothing, nor one meant for an open dialog, and never a
 * held key, a shortcut of the browser's or a key a Vietnamese keyboard is
 * composing a letter with.
 */
function useLessonKeys(onKey: (event: KeyboardEvent) => void) {
  const handle = useEffectEvent(onKey);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || isComposing(event)) return;
      if (inside(event, "[role=dialog], [role=alertdialog]")) return;
      if (event.key !== "Escape" && inside(event, "input, textarea")) return;
      handle(event);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/**
 * The key a button answers to, on it; left out on a touch screen, which has none, and on
 * a narrow one, which is most likely a phone, as the Rating keys in Ôn tập are.
 */
export function KeyHint({ children }: { children: ReactNode }) {
  return (
    <Kbd
      aria-hidden
      className={cn(keycap, "ml-1 max-sm:hidden pointer-coarse:hidden")}
    >
      {children}
    </Kbd>
  );
}

/** The keys of a part of a lesson, as Phím tắt lists them. */
export type ShortcutGroup = { title?: string; keys: { key: string; does: string }[] };

/** The keys of a lesson on Words, by round. */
const WORD_LESSON_SHORTCUTS: ShortcutGroup[] = [
  { title: "Trắc nghiệm, Trắc nghiệm ngược", keys: [{ key: "A – D", does: "Chọn đáp án" }] },
  {
    title: "Lật thẻ",
    keys: [
      { key: "Space", does: "Hiện đáp án" },
      { key: "1 / 2", does: "Chưa nhớ / Đã nhớ" },
    ],
  },
  {
    title: "Mọi vòng",
    keys: [
      { key: "Enter", does: "Tiếp tục" },
      { key: "Esc", does: "Thoát bài" },
      { key: "?", does: "Mở bảng này" },
    ],
  },
];

/** Whether `?` opens Phím tắt: where it is something to type, the keys leave it out. */
function openedByKey(shortcuts: ShortcutGroup[]): boolean {
  return shortcuts.some(({ keys }) => keys.some(({ key }) => key === "?"));
}

/** Phím tắt: the lesson's keys, opened from the header, or with `?` if that is one of them. */
function ShortcutsDialog({
  shortcuts,
  open,
  onOpenChange,
}: {
  shortcuts: ShortcutGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const byKey = openedByKey(shortcuts);
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger
          render={
            <ResponsiveDialogTrigger
              aria-label="Phím tắt"
              aria-keyshortcuts={byKey ? "?" : undefined}
              className={buttonVariants({
                variant: "ghost",
                size: "icon-lg",
                className: "-mr-2 ml-auto shrink-0 pointer-coarse:hidden",
              })}
            />
          }
        >
          <Keyboard />
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Phím tắt
          {byKey && <Kbd aria-hidden>?</Kbd>}
        </TooltipContent>
      </Tooltip>
      <ResponsiveDialogContent className="sm:max-w-sm">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Phím tắt</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <div className="flex flex-col gap-4">
          {shortcuts.map(({ title, keys }, i) => (
            <section key={i} className="flex flex-col gap-2">
              {title && <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>}
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
                {keys.map(({ key, does }) => (
                  <div key={key} className="contents">
                    <dt>
                      <Kbd>{key}</Kbd>
                    </dt>
                    <dd>{does}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** The top of the session: the way out, what is being learned, and how far along. */
export function SessionHeader({
  backHref,
  exitLabel = "Thoát học từ mới",
  lessonUnderWay = false,
  exitNote = "Tiến độ bài này sẽ không được lưu.",
  shortcuts = WORD_LESSON_SHORTCUTS,
  modeName,
  deckName,
  aside,
  children,
}: {
  backHref: string;
  /** What the way out says to screen readers. */
  exitLabel?: string;
  /**
   * Whether a lesson is under way: leaving then asks first, and its keys have
   * Phím tắt.
   */
  lessonUnderWay?: boolean;
  /** What becomes of the Learner's progress if they leave, for them to decide. */
  exitNote?: string;
  /** The lesson's keys. */
  shortcuts?: ShortcutGroup[];
  modeName: string;
  deckName: string;
  /** Something at the row's end, before Phím tắt, such as the Deck switcher. */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const exitClass = buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2 shrink-0" });
  const [exitOpen, setExitOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Esc asks to leave; ? opens Phím tắt, unless it is something to type.
  useLessonKeys((event) => {
    if (!lessonUnderWay) return;
    if (event.key === "Escape") setExitOpen(true);
    else if (event.key === "?" && openedByKey(shortcuts)) setShortcutsOpen(true);
  });

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {lessonUnderWay ? (
          <ExitLesson
            open={exitOpen}
            onOpenChange={setExitOpen}
            label={exitLabel}
            triggerClassName={exitClass}
            backHref={backHref}
            exitNote={exitNote}
          />
        ) : (
          <Link href={backHref} aria-label={exitLabel} className={exitClass}>
            <X />
          </Link>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold tracking-tight">{deckName}</span>
          <span className="truncate text-sm text-muted-foreground">{modeName}</span>
        </div>
        {aside}
        {lessonUnderWay && (
          <ShortcutsDialog shortcuts={shortcuts} open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        )}
      </div>
      {children}
    </header>
  );
}

/** Where the lesson is: its rounds, done and to come, and how far the round has got. */
export function LessonProgress({ step, rounds }: { step: Step; rounds: readonly Round[] }) {
  return (
    <div className="flex flex-col gap-2">
      {rounds.length > 1 && (
        <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Các bước của bài">
          {rounds.map((round, i) => {
            // A round done shows a check in place of its icon.
            const Icon = i < step.roundIndex ? Check : ROUND_ICONS[round];
            return (
              <li
                key={round}
                aria-current={i === step.roundIndex ? "step" : undefined}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
                  i < step.roundIndex && "bg-primary/10 text-primary",
                  i === step.roundIndex && "bg-primary text-primary-foreground",
                  i > step.roundIndex && "bg-muted text-muted-foreground",
                )}
              >
                <Icon aria-hidden className="size-3.5" />
                {ROUND_NAMES[round]}
              </li>
            );
          })}
        </ol>
      )}
      <ProgressMarks
        total={step.total}
        done={step.done}
        current={step.done}
        label={`${ROUND_NAMES[step.round]}: ${step.done}/${step.total} từ`}
      />
    </div>
  );
}

/** How far along a session is: a mark for each thing to do, as Luyện nghe has for each line, and the count. */
export function ProgressMarks({
  total,
  done,
  current,
  label,
}: {
  total: number;
  done: number;
  /** Which one, from 0, the Learner is on; it may be done already. */
  current: number;
  /** What it says to screen readers. */
  label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={label}
      className="flex items-center gap-3"
    >
      <ol aria-hidden className="flex flex-1 gap-1">
        {Array.from({ length: total }, (_, i) => (
          <li
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-200",
              i < done ? "bg-primary" : i === current ? "bg-foreground/40" : "bg-foreground/10",
            )}
          />
        ))}
      </ol>
      <span aria-hidden className="text-base font-medium tabular-nums">
        {current + 1} / {total}
      </span>
    </div>
  );
}

/** A screen between lessons: an icon, what happened, and what to do next. */
export function Message({
  icon,
  title,
  description,
  celebrate = false,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  /** Whether the icon pops in with a burst, for a finished lesson. */
  celebrate?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <span aria-hidden className="relative">
        {celebrate && <Burst />}
        <span
          className={cn(
            "relative grid size-16 place-items-center rounded-full bg-primary/10 text-primary [&_svg]:size-8",
            celebrate && "motion-safe:animate-celebrate",
          )}
        >
          {icon}
        </span>
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="max-w-sm text-muted-foreground text-pretty">{description}</p>}
      </div>
      {children}
    </section>
  );
}

const BURST_COLORS = ["bg-primary", "bg-amber-400", "bg-rose-400", "bg-sky-400", "bg-emerald-400"];

/** Dots flying out from the middle of a finished lesson's icon. */
function Burst() {
  return Array.from({ length: 10 }, (_, i) => (
    <span
      key={i}
      style={{ "--angle": `${i * 36}deg` } as CSSProperties}
      className={cn(
        "absolute top-1/2 left-1/2 -mt-1 -ml-1 size-2 rounded-full opacity-0 motion-safe:animate-burst",
        BURST_COLORS[i % BURST_COLORS.length],
      )}
    />
  ));
}

/** What the front of a Card needs of its Word, in a lesson or in Daily Review. */
type FaceWord = Pick<
  LibraryWord,
  "term" | "partOfSpeech" | "ipaUk" | "ipaUs" | "audioUk" | "audioUs"
>;

/** What the back of a Card needs of its Word. */
type BackWord = Pick<
  LibraryWord,
  "term" | "meaning" | "definition" | "definitionTranslation" | "example" | "exampleTranslation"
>;

/**
 * The Word as the front of its Card shows it. Without its part of speech
 * under a meaning that already shows it.
 */
export function WordFace({
  word,
  autoPlay = false,
  partOfSpeech = true,
}: {
  word: FaceWord;
  autoPlay?: boolean;
  partOfSpeech?: boolean;
}) {
  const accent = use(AccentContext);
  return (
    <div className="flex flex-col items-center gap-3">
      {partOfSpeech && (
        <Badge variant="secondary" className="h-7 px-3 text-sm">
          {partOfSpeechLabel(word.partOfSpeech)}
        </Badge>
      )}
      <h1 lang="en" className="font-term text-4xl font-bold break-words sm:text-5xl">
        {word.term}
      </h1>
      {/* Both accents as dictionary rows: label, IPA, then the speaker; the Learner's own plays as the card shows. */}
      <div className="mx-auto grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-1">
        {ACCENTS.map(({ accent: shown, label, short }) => (
          <div key={shown} className="contents">
            <Badge variant="outline" className="h-6 w-9 justify-center px-2 text-xs text-muted-foreground">
              <span aria-hidden>{short}</span>
              <span className="sr-only">{label}</span>
            </Badge>
            <span className="text-left text-lg text-muted-foreground">
              <Ipa word={word} accent={shown} />
            </span>
            <WordAudioButton
              word={word}
              accent={shown}
              autoPlay={autoPlay && shown === accent}
              className="rounded-full bg-muted hover:bg-muted-foreground/15"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The meaning, Definition and example of the Word, as the back of its Card shows them. */
export function WordBack({ word }: { word: BackWord }) {
  return (
    <div className="flex w-full flex-col gap-4 text-left">
      <p className="text-2xl font-semibold text-pretty sm:text-3xl">{word.meaning}</p>
      <div className="flex w-full flex-col gap-3">
        <WordDefinition word={word} />
        <ExampleBox word={word} />
      </div>
    </div>
  );
}

export function LessonStep({
  step,
  words,
  pending,
  onAnswer,
}: {
  step: Step;
  words: LibraryWord[];
  pending: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  const word = words.find((w) => w.id === step.wordId)!;
  const props = { word, pending, onAnswer };
  return (
    <div className="flex flex-1 flex-col gap-4">
      {ROUND_PROMPTS[step.round] && (
        <p className="text-sm font-medium text-muted-foreground">{ROUND_PROMPTS[step.round]}</p>
      )}
      {step.round === "choice" && <QuizStep {...props} words={words} reverse={false} />}
      {step.round === "reverse" && <QuizStep {...props} words={words} reverse />}
      {step.round === "write" && <WriteStep {...props} />}
      {step.round === "flip" && <FlipStep {...props} />}
    </div>
  );
}

type StepProps = {
  word: LibraryWord;
  pending: boolean;
  onAnswer: (correct: boolean) => void;
};

/** The meaning of the Word, as Quiz ngược and Viết lại ask from it. */
function MeaningFace({ word }: { word: LibraryWord }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Badge variant="secondary" className="h-7 px-3 text-sm">
        {partOfSpeechLabel(word.partOfSpeech)}
      </Badge>
      <p className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{word.meaning}</p>
    </div>
  );
}

/**
 * The Word's example sentence with a gap wherever the Word stands, all of
 * one width so the gap gives no hint of its length, over the sentence in
 * Vietnamese. Shown only when `hasGap`.
 */
function GapExample({ word }: { word: LibraryWord }) {
  const parts = markTerm(word.example, word.term);
  return (
    <LanguageLines
      className="w-full rounded-2xl bg-muted/60 px-4 py-3 text-left"
      lines={[
        {
          lang: "en",
          className: "font-medium",
          text: parts.map((part, i) =>
            part.term ? (
              <span
                key={i}
                className="mx-0.5 inline-block w-16 translate-y-0.5 border-b-2 border-primary align-baseline"
              >
                <span className="sr-only">chỗ trống</span>
              </span>
            ) : (
              part.text
            ),
          ),
        },
        { lang: "vi", text: word.exampleTranslation, className: "text-sm text-muted-foreground" },
      ]}
    />
  );
}

/**
 * Whether the Word is found in its example, to leave a gap there. Not in an
 * irregular form such as "went": that sentence would give the answer away.
 */
function hasGap(word: LibraryWord) {
  return markTerm(word.example, word.term).some((part) => part.term);
}

/** Whether an answer was right, and what to know about it. */
function Feedback({ correct, children }: { correct: boolean; children: ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl px-4 py-3 text-left motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2",
        correct ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
      )}
    >
      {correct ? (
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      ) : (
        <CircleX aria-hidden className="mt-0.5 size-5 shrink-0" />
      )}
      <p className="font-medium">{children}</p>
    </div>
  );
}

/**
 * A key on a button, in the button's own colour: the Quiz options' A–D, the Rating keys in
 * Ôn tập and every KeyHint. Its fill is tinted from that colour too, not paper, which
 * would sit as a dark block on a filled button.
 */
export const keycap =
  "bg-current/10 font-semibold text-current shadow-[0_1px_0_0] shadow-current/20 ring-1 ring-current/25";

const OPTION_KEYS = ["A", "B", "C", "D"];

/** How long a right answer stays marked before the next question: the pop, then a beat to see it. */
const RIGHT_PAUSE_MS = 700;

/** Longer where the Word is heard once answered (Quiz ngược, Viết lại): time for it to be said. */
const SPOKEN_PAUSE_MS = 1300;

/**
 * Moves on by itself once the answer is right; only a miss waits for
 * Tiếp tục, so what went wrong can be read.
 */
function useMoveOnWhenRight(
  right: boolean,
  onAnswer: (correct: boolean) => void,
  pauseMs = RIGHT_PAUSE_MS,
) {
  const moveOn = useEffectEvent(() => onAnswer(true));
  useEffect(() => {
    if (!right) return;
    const timer = setTimeout(moveOn, pauseMs);
    return () => clearTimeout(timer);
  }, [right, pauseMs]);
}

/**
 * Quiz: pick the meaning of the Word. Quiz ngược (`reverse`): pick the Word
 * for its meaning and the gap in its example, heard only once answered. After a wrong pick nothing is shown twice: the right
 * option carries the answer, the wrong one says what it really is, and the
 * question's card adds the one thing still unseen, the Word in its example.
 */
function QuizStep({
  word,
  words,
  reverse,
  pending,
  onAnswer,
}: StepProps & { words: LibraryWord[]; reverse: boolean }) {
  const label = (w: LibraryWord) => (reverse ? w.term : w.meaning);
  // Shuffled once per question, as the step is keyed.
  const [options] = useState(() => choices(word, words, label, Math.random));
  const [chosen, setChosen] = useState<string | null>(null);
  const correct = chosen === word.id;
  const missed = chosen !== null && !correct;
  const accent = use(AccentContext);

  // Quiz ngược says the Word once answered, so it waits as Viết lại does.
  useMoveOnWhenRight(correct, onAnswer, reverse ? SPOKEN_PAUSE_MS : RIGHT_PAUSE_MS);

  function pick(option: LibraryWord) {
    if (chosen !== null) return;
    setChosen(option.id);
    playFeedback(option.id === word.id ? "right" : "wrong");
    if (reverse) sayWord(word, accent);
  }

  // 1–4 or A–D pick an option; Enter goes on after a miss.
  useLessonKeys((event) => {
    if (chosen === null) {
      const key = event.key.toLowerCase();
      const i = Math.max(["1", "2", "3", "4"].indexOf(key), ["a", "b", "c", "d"].indexOf(key));
      if (i >= 0 && options[i]) {
        event.preventDefault();
        pick(options[i]);
      }
    } else if (missed && !pending && event.key === "Enter") {
      // Kept from the focused Tiếp tục too, which would answer twice.
      event.preventDefault();
      onAnswer(false);
    }
  });

  return (
    <>
      {/* Compact from sm, with the options two by two, so a missed question fits a desktop screen unscrolled. */}
      {/* It fills the height, as a Review Card does, so the options sit low, near the thumb. */}
      <section className={cn(card, "flex-1 sm:py-8")}>
        {/* Quiz says the Word as its card shows; Quiz ngược, whose card is the meaning, only once answered. */}
        {reverse ? <MeaningFace word={word} /> : <WordFace word={word} autoPlay />}
        {/* Quiz ngược asks the Word from its Definition and into its example: the gap, filled once answered. */}
        {/* Only the Definition in Vietnamese: the English one can hold the Word itself. */}
        {reverse && (chosen !== null || hasGap(word) || word.definitionTranslation) && (
          <div className="flex w-full flex-col gap-3 border-t pt-6">
            <WordDefinition word={{ definition: "", definitionTranslation: word.definitionTranslation }} />
            {chosen !== null ? <ExampleBox word={word} /> : hasGap(word) && <GapExample word={word} />}
          </div>
        )}
        {missed && !reverse && (
          <div className="w-full border-t pt-6 motion-safe:animate-in motion-safe:fade-in">
            <ExampleBox word={word} />
          </div>
        )}
      </section>
      <ul
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        aria-label={reverse ? "Chọn từ đúng" : "Chọn nghĩa đúng"}
      >
        {options.map((option, i) => {
          const isAnswer = option.id === word.id;
          const showRight = chosen !== null && isAnswer;
          const showWrong = chosen === option.id && !isAnswer;
          return (
            <li key={option.id}>
              <Button
                variant="outline"
                disabled={chosen !== null}
                aria-keyshortcuts={String(i + 1)}
                onClick={() => pick(option)}
                className={cn(
                  // Full height, so two options on one row match.
                  // Paper on the frost page, as DESIGN.md sets a card apart: a
                  // 1px hairline, mist on hover, and the Button's own 1px press.
                  "h-full min-h-14 w-full justify-start gap-3 rounded-xl px-3 py-3 text-left text-base whitespace-normal disabled:opacity-100",
                  !showRight && !showWrong && "bg-card dark:bg-card",
                  // The dark: and hover: twins outrank the outline Button's own dark border
                  // and hover fill: the pointer still rests on the pick as it is marked.
                  showRight && "border-primary bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary dark:border-primary dark:bg-primary/15 dark:hover:bg-primary/15 motion-safe:animate-answer-pop",
                  showWrong && "border-destructive bg-destructive/10 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-destructive dark:bg-destructive/15 dark:hover:bg-destructive/15 motion-safe:animate-answer-shake",
                  // After a miss the rest step back, leaving the right and the wrong pick side by side.
                  // Not after a right pick: the next question follows at once, and dimming
                  // the rest only to light them again with it reads as a flicker.
                  missed && !showRight && !showWrong && "disabled:opacity-50",
                )}
              >
                {/* The option's letter, as the Rating keys in Ôn tập; the key picks it too. */}
                <Kbd
                  aria-hidden
                  className={cn(keycap, "size-6 shrink-0")}
                >
                  {OPTION_KEYS[i]}
                </Kbd>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span lang={reverse ? "en" : undefined}>{label(option)}</span>
                  {/* What the wrong pick really is, so the two Words stay apart. */}
                  {showWrong && (
                    <span className="text-sm font-normal text-destructive/80">
                      {reverse ? (
                        <>nghĩa là {option.meaning}</>
                      ) : (
                        <>
                          là nghĩa của <span lang="en" className="font-medium">{option.term}</span>
                        </>
                      )}
                    </span>
                  )}
                </span>
                {/* The mark once answered. */}
                {showRight && <Check aria-hidden className="size-5" />}
                {showWrong && <X aria-hidden className="size-5" />}
                {showRight && <span className="sr-only">Đúng</span>}
                {showWrong && <span className="sr-only">Sai</span>}
              </Button>
            </li>
          );
        })}
      </ul>
      {/* The marked options say it on screen; this says it to screen readers.
          Out of the flow (sr-only is absolute), so it adds no gap: a right pick
          must not shorten the card above in the moment before the next question. */}
      {chosen !== null && (
        <p role="status" className="sr-only">
          {correct ? "Đúng" : `Chưa đúng, đáp án là ${label(word)}`}
        </p>
      )}
      {missed && (
        <Button
          size="lg"
          className="h-12"
          autoFocus
          aria-keyshortcuts="Enter"
          disabled={pending}
          onClick={() => onAnswer(false)}
        >
          Tiếp tục
          <KeyHint>Enter</KeyHint>
        </Button>
      )}
    </>
  );
}

/**
 * Viết lại: type the Word from its meaning, on the card under it, as if
 * writing it there. Each Gợi ý opens one more letter tile; opening them all
 * counts as a miss. Checked, the Word shows and is heard; a miss also shows
 * what was typed, struck out, over it.
 */
function WriteStep({ word, pending, onAnswer }: StepProps) {
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const shown = hint(word.term, revealed);
  useMoveOnWhenRight(result === true, onAnswer, SPOKEN_PAUSE_MS);

  // Enter goes on after a miss; before, it checks, as the form's own.
  useLessonKeys((event) => {
    if (result === false && !pending && event.key === "Enter") {
      event.preventDefault();
      onAnswer(false);
    }
  });

  function check(event: FormEvent) {
    event.preventDefault();
    if (!typed.trim() || result !== null) return;
    const right = matchesTerm(typed, word.term) && !shown.revealedAll;
    setResult(right);
    playFeedback(right ? "right" : "wrong");
  }

  return (
    <form onSubmit={check} className="flex flex-1 flex-col gap-4">
      <section
        className={cn(
          card,
          "flex-1",
          result === true && "motion-safe:animate-answer-pop",
          result === false && "motion-safe:animate-answer-shake",
        )}
      >
        <MeaningFace word={word} />
        {result === null ? (
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            {revealed > 0 && <HintTiles term={word.term} revealed={revealed} label={shown.text} />}
            <Input
              autoFocus
              lang="en"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="Gõ từ có nghĩa này"
              placeholder="Gõ từ tiếng Anh"
              value={typed}
              disabled={pending}
              onChange={(e) => setTyped(e.target.value)}
              // Written on the card: an underline rather than a box.
              className="h-auto rounded-none border-0 border-b-2 border-input bg-transparent px-0 pb-2 text-center text-3xl font-semibold placeholder:text-xl placeholder:font-normal focus-visible:border-primary focus-visible:ring-0 md:text-3xl dark:bg-transparent"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            {result === false && (
              <p className="flex flex-col items-center gap-1">
                <span className="text-xs text-muted-foreground">Bạn đã gõ</span>
                <span
                  lang="en"
                  className="text-2xl font-semibold break-all text-destructive line-through decoration-2"
                >
                  {typed.trim()}
                </span>
              </p>
            )}
            {/* Heard as it shows, right or wrong, so its spelling meets its sound. */}
            <WordFace word={word} partOfSpeech={false} autoPlay />
          </div>
        )}
      </section>
      {result === null ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12 bg-card hover:bg-muted dark:bg-card"
            disabled={pending || shown.revealedAll}
            onClick={() => setRevealed((r) => r + 1)}
          >
            <Lightbulb aria-hidden />
            Gợi ý
          </Button>
          <Button type="submit" size="lg" className="h-12 flex-1" disabled={pending || !typed.trim()}>
            Kiểm tra
          </Button>
        </div>
      ) : result ? (
        // The Word popping up says it; this says it to screen readers.
        <p role="status" className="sr-only">
          Đúng
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* What was typed against the Word says the rest; only a spent hint needs saying. */}
          {shown.revealedAll ? (
            <Feedback correct={false}>Bạn đã xem hết gợi ý, lần này tính là sai.</Feedback>
          ) : (
            <p role="status" className="sr-only">
              Chưa đúng, đáp án là {word.term}
            </p>
          )}
          <Button
            type="button"
            size="lg"
            className="h-12"
            autoFocus
            aria-keyshortcuts="Enter"
            disabled={pending}
            onClick={() => onAnswer(false)}
          >
            Tiếp tục
            <KeyHint>Enter</KeyHint>
          </Button>
        </div>
      )}
    </form>
  );
}

/** The Word's letters as tiles, the first `revealed` of them open, a gap between words. */
function HintTiles({ term, revealed, label }: { term: string; revealed: number; label: string }) {
  let index = 0;
  return (
    <p aria-label={`Gợi ý: ${label}`} className="flex flex-wrap justify-center gap-x-4 gap-y-2">
      {term.split(" ").map((part, w) => (
        <span key={w} aria-hidden className="flex gap-1">
          {[...part].map((letter, i) => {
            const open = index++ < revealed;
            return (
              <span
                key={i}
                lang="en"
                className={cn(
                  "grid size-9 place-items-center rounded-lg text-lg font-semibold",
                  open ? "bg-muted text-foreground" : "ring-1 ring-foreground/15 ring-inset",
                )}
              >
                {open ? letter : ""}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}

/**
 * Lật thẻ: Hiện đáp án (Space), then say Chưa nhớ or Đã nhớ. A Card marked
 * Chưa nhớ comes back later in the lesson.
 */
function FlipStep({ word, pending, onAnswer }: StepProps) {
  const [flipped, setFlipped] = useState(false);

  // Space or Enter shows the answer; then 1 is Chưa nhớ and 2 Đã nhớ.
  useLessonKeys((event) => {
    if (!flipped) {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setFlipped(true);
      }
    } else if (!pending && (event.key === "1" || event.key === "2")) {
      event.preventDefault();
      onAnswer(event.key === "2");
    }
  });

  return (
    <>
      <section aria-live="polite" className={cn(card, "flex-1")}>
        <WordFace word={word} />
        {flipped ? (
          <WordBack word={word} />
        ) : (
          <p className="text-sm text-muted-foreground">Nhớ lại nghĩa của từ trước khi xem đáp án.</p>
        )}
      </section>
      {flipped ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự chấm">
          <Button
            variant="outline"
            className="h-14 border-destructive/40 bg-card text-base dark:border-destructive/40 dark:bg-card text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15"
            aria-keyshortcuts="1"
            disabled={pending}
            onClick={() => onAnswer(false)}
          >
            <X aria-hidden />
            Chưa nhớ
            <KeyHint>1</KeyHint>
          </Button>
          <Button
            className="h-14 text-base"
            aria-keyshortcuts="2"
            disabled={pending}
            onClick={() => onAnswer(true)}
          >
            <Check aria-hidden />
            Đã nhớ
            <KeyHint>2</KeyHint>
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          className="h-14 text-base"
          aria-keyshortcuts="Space"
          onClick={() => setFlipped(true)}
        >
          Hiện đáp án
          <KeyHint>Space</KeyHint>
        </Button>
      )}
    </>
  );
}

/** How each Word of a finished lesson went: remembered, or missed. */
export function LessonResults({
  results,
  pool,
  label,
}: {
  results: LessonResult[];
  /** Words to find each result's term in. */
  pool: LibraryWord[];
  label: string;
}) {
  return (
    <ul className="flex flex-wrap justify-center gap-2" aria-label={label}>
      {results.map((r) => (
        <li key={r.wordId}>
          <Badge
            variant="outline"
            lang="en"
            className={cn("h-7 px-3 text-sm", r.missed && "border-destructive/40 text-destructive dark:border-destructive/40")}
          >
            {r.missed ? <CircleX aria-label="Cần ôn thêm" /> : <CircleCheck aria-label="Đã nhớ" />}
            {pool.find((w) => w.id === r.wordId)?.term}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
