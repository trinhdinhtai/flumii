import type { LessonResult } from "@flumii/core";

/**
 * The rounds of a lesson:
 * - Quiz (`choice`): pick the meaning of the Word.
 * - Quiz ngược (`reverse`): pick the Word for the meaning and the gap in its example.
 * - Viết lại (`write`): type the Word from its meaning, with hints.
 * - Lật thẻ (`flip`): show the answer, then say Chưa nhớ or Đã nhớ.
 */
export type Round = "choice" | "reverse" | "write" | "flip";

/** How many Words a Learner picks Học for before a lesson starts. */
export const LESSON_SIZE = 5;

/** At most this many Words left over join the lesson rather than make a lesson of their own. */
export const LESSON_TOP_UP = 2;

/**
 * How many Words the coming lesson takes, out of the `available` Words that
 * could still go in it: LESSON_SIZE, or all of them when only up to
 * LESSON_TOP_UP would be left over, so no lesson of one or two Words trails.
 */
export function lessonSize(available: number): number {
  const leftOver = available - LESSON_SIZE;
  return leftOver > 0 && leftOver <= LESSON_TOP_UP ? available : LESSON_SIZE;
}

/**
 * Ghi nhớ sâu: Quiz, Quiz ngược, then Viết lại. No round shows the Card
 * first: the Learner saw it when picking Học, and a lesson asks from there.
 */
export const DEEP_ROUNDS: readonly Round[] = ["choice", "reverse", "write"];

/** Học nhanh với Flashcard: Lật thẻ only. */
export const QUICK_ROUNDS: readonly Round[] = ["flip"];

/** The ways to run a lesson: the deep rounds, or Lật thẻ only (?mode=nhanh). */
export type LessonMode = "sau" | "nhanh";

/**
 * Each way to run a lesson: its rounds, what it is called when learning new
 * Words and when practicing learned ones (Luyện lại), and what it does.
 */
export const MODES: Record<
  LessonMode,
  { rounds: readonly Round[]; learnName: string; practiceName: string; detail: string }
> = {
  sau: {
    rounds: DEEP_ROUNDS,
    learnName: "Ghi nhớ sâu",
    practiceName: "Luyện lại kỹ",
    detail: "Từng từ qua quiz, quiz ngược và viết lại.",
  },
  nhanh: {
    rounds: QUICK_ROUNDS,
    learnName: "Học nhanh với Flashcard",
    practiceName: "Luyện lại nhanh với Flashcard",
    detail: "Chỉ lật thẻ và tự chấm, đi qua nhiều từ nhanh hơn.",
  },
};

/** The `mode` search param as a LessonMode: deep unless it is "nhanh". */
export function lessonMode(param: unknown): LessonMode {
  return param === "nhanh" ? "nhanh" : "sau";
}

/** A lesson on some Words, as it runs in the browser. */
export type Lesson = {
  wordIds: readonly string[];
  rounds: readonly Round[];
  /** The round being played; rounds.length once the lesson is over. */
  roundIndex: number;
  /** The Words still to ask in this round; the first one is asked now. */
  queue: readonly string[];
  /** Words answered wrong, or marked Chưa nhớ, in any round. */
  missed: readonly string[];
};

/** What a lesson asks now, and how far its round has got. */
export type Step = {
  round: Round;
  wordId: string;
  roundIndex: number;
  roundCount: number;
  /** Words of the round answered for good. */
  done: number;
  total: number;
};

export function startLesson(wordIds: readonly string[], rounds: readonly Round[]): Lesson {
  if (wordIds.length === 0) throw new Error("A lesson has at least one Word");
  return { wordIds, rounds, roundIndex: 0, queue: wordIds, missed: [] };
}

/** What the lesson asks now, or null once it is over. */
export function currentStep(lesson: Lesson): Step | null {
  const { rounds, roundIndex, queue, wordIds } = lesson;
  if (roundIndex >= rounds.length) return null;
  return {
    round: rounds[roundIndex],
    wordId: queue[0],
    roundIndex,
    roundCount: rounds.length,
    done: wordIds.length - new Set(queue).size,
    total: wordIds.length,
  };
}

/**
 * The lesson after the Learner answered the current step: right or wrong,
 * or Đã nhớ or Chưa nhớ on Lật thẻ. A Word answered wrong is missed and
 * asked again at the end of the round.
 */
export function answer(lesson: Lesson, correct: boolean): Lesson {
  const step = currentStep(lesson);
  if (!step) throw new Error("The lesson is over");
  const [wordId, ...rest] = lesson.queue;
  const next: Lesson =
    correct
      ? { ...lesson, queue: rest }
      : {
          ...lesson,
          queue: [...rest, wordId],
          missed: lesson.missed.includes(wordId) ? lesson.missed : [...lesson.missed, wordId],
        };
  if (next.queue.length > 0) return next;
  return { ...next, roundIndex: next.roundIndex + 1, queue: next.wordIds };
}

/** Whether each Word was missed, in lesson order, once the lesson is over. */
export function lessonResults(lesson: Lesson): LessonResult[] {
  if (currentStep(lesson)) throw new Error("The lesson is not over yet");
  return lesson.wordIds.map((wordId) => ({
    wordId,
    missed: lesson.missed.includes(wordId),
  }));
}

/**
 * Up to four options to choose from for `word` in a Quiz: itself and other
 * Words of `pool`, no `label` twice, in random order.
 */
export function choices<W extends { id: string }>(
  word: W,
  pool: readonly W[],
  label: (w: W) => string,
  random: () => number,
): W[] {
  const seen = new Set([label(word)]);
  const others = shuffle(pool, random).filter((w) => {
    if (seen.has(label(w))) return false;
    seen.add(label(w));
    return true;
  });
  return shuffle([word, ...others.slice(0, 3)], random);
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A term with its case and spaces made plain, for comparing what was typed. */
function plain(text: string) {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Whether `typed` is the term, whatever its case and spacing. */
export function matchesTerm(typed: string, term: string): boolean {
  return plain(typed) === plain(term);
}

/**
 * The hint for `term` after `revealed` letters were asked for: those
 * letters from the start, the rest as "_", spaces kept. Once every letter
 * shows, the answer counts as a miss.
 */
export function hint(term: string, revealed: number): { text: string; revealedAll: boolean } {
  let shown = 0;
  const text = [...term]
    .map((c) => {
      if (c === " ") return c;
      return shown++ < revealed ? c : "_";
    })
    .join("");
  return { text, revealedAll: revealed >= shown };
}
