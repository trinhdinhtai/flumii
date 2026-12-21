import { describe, expect, it } from "vitest";
import {
  answer,
  choices,
  currentStep,
  DEEP_ROUNDS,
  hint,
  lessonResults,
  lessonSize,
  matchesTerm,
  QUICK_ROUNDS,
  startLesson,
} from "./lesson";

/** Answers every step with `correct(step)` until the lesson ends; returns the steps. */
function play(
  lesson: ReturnType<typeof startLesson>,
  correct: (step: NonNullable<ReturnType<typeof currentStep>>) => boolean,
) {
  const steps = [];
  for (let step = currentStep(lesson); step; step = currentStep(lesson)) {
    steps.push(`${step.round}:${step.wordId}`);
    lesson = answer(lesson, correct(step));
  }
  return { steps, lesson };
}

describe("Ghi nhớ sâu lesson", () => {
  it("asks each Word in Quiz, Quiz ngược and Viết lại, in that order", () => {
    const { steps, lesson } = play(startLesson(["a", "b"], DEEP_ROUNDS), () => true);

    expect(steps).toEqual([
      "choice:a", "choice:b",
      "reverse:a", "reverse:b",
      "write:a", "write:b",
    ]);
    expect(lessonResults(lesson)).toEqual([
      { wordId: "a", missed: false },
      { wordId: "b", missed: false },
    ]);
  });

  it.each(["choice", "reverse", "write"] as const)(
    "asks a Word missed in %s again at the end of that round, until it is right",
    (round) => {
      let misses = 2;
      const { steps, lesson } = play(startLesson(["a", "b", "c"], DEEP_ROUNDS), (step) =>
        step.round === round && step.wordId === "a" && misses-- > 0 ? false : true,
      );

      expect(steps.filter((s) => s.startsWith(`${round}:`))).toEqual([
        `${round}:a`, `${round}:b`, `${round}:c`, `${round}:a`, `${round}:a`,
      ]);
      expect(lessonResults(lesson)).toEqual([
        { wordId: "a", missed: true },
        { wordId: "b", missed: false },
        { wordId: "c", missed: false },
      ]);
    },
  );

  it("tells how far the round has got, counting a Word asked again as still to do", () => {
    let lesson = startLesson(["a", "b"], DEEP_ROUNDS);
    lesson = answer(answer(lesson, true), true);
    expect(currentStep(lesson)).toMatchObject({ round: "reverse", roundIndex: 1, roundCount: 3, done: 0, total: 2 });

    lesson = answer(lesson, false);
    expect(currentStep(lesson)).toMatchObject({ wordId: "b", done: 0, total: 2 });
    lesson = answer(lesson, true);
    expect(currentStep(lesson)).toMatchObject({ wordId: "a", done: 1, total: 2 });
  });
});

describe("Học nhanh lesson", () => {
  it("only flips each Card", () => {
    const { steps, lesson } = play(startLesson(["a", "b"], QUICK_ROUNDS), () => true);

    expect(steps).toEqual(["flip:a", "flip:b"]);
    expect(lessonResults(lesson)).toEqual([
      { wordId: "a", missed: false },
      { wordId: "b", missed: false },
    ]);
  });

  it("brings a Card marked Chưa nhớ back in the same lesson until it is remembered", () => {
    let misses = 2;
    const { steps, lesson } = play(startLesson(["a", "b"], QUICK_ROUNDS), (step) =>
      step.wordId === "a" && misses-- > 0 ? false : true,
    );

    expect(steps).toEqual(["flip:a", "flip:b", "flip:a", "flip:a"]);
    expect(lessonResults(lesson)).toEqual([
      { wordId: "a", missed: true },
      { wordId: "b", missed: false },
    ]);
  });
});

it("has no results until the lesson ends", () => {
  expect(() => lessonResults(startLesson(["a"], QUICK_ROUNDS))).toThrow();
});

describe("lessonSize", () => {
  it("takes LESSON_SIZE Words when enough are left for later lessons", () => {
    expect(lessonSize(21)).toBe(5);
    expect(lessonSize(8)).toBe(5);
  });

  it("takes in up to two Words that would be left over", () => {
    expect(lessonSize(6)).toBe(6);
    expect(lessonSize(7)).toBe(7);
  });

  it("lets 21 Words end on a lesson of 6, not of 1", () => {
    const lessons = [];
    for (let left = 21; left > 0; ) {
      const size = Math.min(lessonSize(left), left);
      lessons.push(size);
      left -= size;
    }
    expect(lessons).toEqual([5, 5, 5, 6]);
  });

  it("keeps LESSON_SIZE when fewer Words are available", () => {
    expect(lessonSize(3)).toBe(5);
  });
});

describe("choices", () => {
  const word = (id: string, meaning = `nghĩa ${id}`) => ({ id, meaning });
  const meaning = (w: { meaning: string }) => w.meaning;

  it("gives the right answer and three others, each label once", () => {
    const pool = [word("a"), word("b"), word("c"), word("d", "nghĩa a"), word("e"), word("f")];

    const options = choices(pool[0], pool, meaning, () => 0);

    expect(options).toHaveLength(4);
    expect(options.map((c) => c.id)).toContain("a");
    expect(new Set(options.map(meaning)).size).toBe(4);
  });

  it("gives fewer choices when the pool has fewer labels", () => {
    const pool = [word("a"), word("b")];

    expect(choices(pool[0], pool, meaning, Math.random).map((c) => c.id).sort()).toEqual(["a", "b"]);
  });
});

describe("typing a Word", () => {
  it("matches whatever the case and spacing", () => {
    expect(matchesTerm("  Follow   UP ", "follow up")).toBe(true);
    expect(matchesTerm("follow", "follow up")).toBe(false);
  });

  it("reveals one more letter with each hint, keeping spaces, until the whole Word shows", () => {
    expect(hint("follow up", 0)).toEqual({ text: "______ __", revealedAll: false });
    expect(hint("follow up", 2)).toEqual({ text: "fo____ __", revealedAll: false });
    expect(hint("follow up", 7)).toEqual({ text: "follow u_", revealedAll: false });
    expect(hint("follow up", 8)).toEqual({ text: "follow up", revealedAll: true });
    expect(hint("follow up", 9)).toEqual({ text: "follow up", revealedAll: true });
  });
});
