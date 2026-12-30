import { describe, expect, it } from "vitest";
import {
  GrammarExerciseAnsweredError,
  GrammarRunCancelledError,
  type GrammarExercise,
  type GrammarExerciseInput,
  type GrammarExerciseToDo,
  type GrammarLevel,
  type PlacementTestToDo,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-18T08:00:00Z");
const DAY = 24 * 3_600_000;

/** `count` gap exercises of the lesson `title`, "`title` `difficulty`.1 ___." and on, each answered "right". */
function gaps(title: string, difficulty: 1 | 2 | 3, count: number): GrammarExerciseInput[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: "gap",
    prompt: `${title} ${difficulty}.${i + 1} ___.`,
    answers: ["right"],
    explanation: "Vì vậy.",
    difficulty,
  }));
}

const promptsOf = (run: { exercises: { prompt: string }[] }) => run.exercises.map(({ prompt }) => prompt);
/** The lesson an exercise of gaps() is of. */
const titleOf = ({ prompt }: { prompt: string }) => prompt.split(" ")[0];
const answerTo = (right: boolean) => ({ kind: "gap" as const, text: right ? "right" : "wrong" });

/** A signed-in Learner, and what a test needs to give them Grammar Lessons and do Placement Tests. */
async function withLearner() {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const { core, clock } = test;
  const operator = await test.signInOperator();
  const learnerId = (await core.ensureLearner(await test.signUp("learner@example.com"))).id;

  /** Writes a draft Grammar Lesson, with 8 easy exercises and `more`. */
  const draft = async (title: string, more = gaps(title, 2, 6), level: GrammarLevel = "A1", points: string[] = []) => {
    const { id, slug } = await operator.createGrammarLesson({ title, level });
    const lesson = {
      title,
      level,
      points,
      explanation: "Dùng để nói ai là gì.",
      examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
    };
    await operator.saveGrammarLesson(id, { ...lesson, exercises: [...gaps(title, 1, 8), ...more] });
    const edit = async (change: (exercises: GrammarExercise[]) => GrammarExerciseInput[]) =>
      operator.saveGrammarLesson(id, { ...lesson, exercises: change((await operator.getGrammarLesson(id))!.exercises) });
    return { id, slug, edit };
  };
  const publish = async (...lesson: Parameters<typeof draft>) => {
    const made = await draft(...lesson);
    await operator.generateGrammarAudio(made.id);
    expect(await operator.publishGrammarLesson(made.id)).toEqual({ published: true });
    return made;
  };
  /** Publishes the A1 lessons Một, Hai, Ba, Bốn and Năm, whose test has 10 exercises: 8 right pass it. */
  const publishFive = async () => {
    const lessons = [];
    for (const title of ["Một", "Hai", "Ba", "Bốn", "Năm"]) lessons.push(await publish(title));
    return lessons;
  };

  const start = async (level = "A1", learner = learnerId) => (await core.startPlacementTest(learner, level))!;
  /** Answers every exercise left of `run`, right but the first `count` of each lesson in `wrong`, and gives how it went. */
  const finish = async (run: PlacementTestToDo, wrong: Record<string, number> = {}) => {
    const left = { ...wrong };
    let completed = null;
    for (const exercise of run.exercises as GrammarExerciseToDo[]) {
      const right = !(left[titleOf(exercise)]-- > 0);
      ({ completed } = await core.answerPlacementTest(learnerId, run.runId, exercise.id, answerTo(right)));
    }
    return completed!;
  };
  /** Does a Grammar Run of the lesson `slug`, `rights` of its 8 right. */
  const doLesson = async (slug: string, rights = 8) => {
    const { runId, exercises } = (await core.startGrammarRun(learnerId, slug))!;
    for (const [i, { id }] of exercises.entries()) await core.answerGrammarExercise(learnerId, runId, id, answerTo(i < rights));
  };
  /** How the Learner stands with each lesson of the path, by title. */
  const standings = async (learner = learnerId) =>
    Object.fromEntries(
      (await core.grammarPath(learner)).flatMap(({ lessons }) =>
        lessons.map(({ title, status, completed, known }) => [title, { status, completed, known }]),
      ),
    );
  /** The titles of the lessons the Learner knows. */
  const knownTitles = async () => Object.entries(await standings()).flatMap(([title, { known }]) => (known ? [title] : []));
  const wait = (ms: number) => clock.set(new Date(clock.now().getTime() + ms));
  return { ...test, operator, learnerId, draft, publish, publishFive, start, finish, doLesson, standings, knownTitles, wait };
}

describe("Beginning a Placement Test", () => {
  it("asks 2 exercises of difficulty 2 of each published lesson of the level", async () => {
    const { operator, publish, draft, start } = await withLearner();
    await publish("Một", [...gaps("Một", 2, 4), ...gaps("Một", 3, 4)]);
    await publish("Hai");
    await publish("Khác", undefined, "A2");
    await draft("Nháp");
    await operator.hideGrammarLesson((await publish("Ẩn")).id);

    const run = await start();

    expect(run.level).toBe("A1");
    expect(run.exercises.map(titleOf).sort()).toEqual(["Hai", "Hai", "Một", "Một"]);
    expect(new Set(promptsOf(run)).size).toBe(4);
    expect(promptsOf(run).every((prompt) => / 2\.\d /.test(prompt))).toBe(true);
  });

  it("takes harder exercises, then easier ones, of a lesson short of those of difficulty 2", async () => {
    const { publish, start } = await withLearner();
    await publish("Một", [...gaps("Một", 2, 1), ...gaps("Một", 3, 1)]);
    await publish("Hai", gaps("Hai", 2, 1));

    const counts = promptsOf(await start()).map((prompt) => prompt.split(".")[0]);

    expect(counts.sort()).toEqual(["Hai 1", "Hai 2", "Một 2", "Một 3"]);
  });

  it("does not begin for a level with no published lesson, nor one there is not", async () => {
    const { core, learnerId, publish } = await withLearner();
    await publish("Một");

    expect(await core.startPlacementTest(learnerId, "B1")).toBeNull();
    expect(await core.startPlacementTest(learnerId, "D1")).toBeNull();
  });

  it("does not tell the right answers, and is picked up where it was left, whatever is published since", async () => {
    const { core, learnerId, publish, start } = await withLearner();
    await publish("Một");
    await publish("Hai");
    const run = await start();
    expect(JSON.stringify(run)).not.toMatch(/Vì vậy|right/);
    const [first, ...others] = run.exercises;
    const answered = { given: "right", right: true, answers: ["right"], explanation: "Vì vậy." };
    expect(await core.answerPlacementTest(learnerId, run.runId, first.id, answerTo(true))).toEqual({ ...answered, completed: null });
    await publish("Ba");

    expect(await start()).toEqual({ ...run, exercises: [{ ...first, answered }, ...others] });
  });

  it("asks other exercises when done again, passed or not", async () => {
    const { publish, start, finish } = await withLearner();
    await publish("Một", gaps("Một", 2, 6));
    const seen: string[] = [];
    for (const wrong of [2, 0, 0]) {
      const run = await start();
      seen.push(...promptsOf(run));
      await finish(run, { Một: wrong });
    }

    expect(new Set(seen).size).toBe(6);
  });
});

describe("Completing a Placement Test", () => {
  it("makes the lessons with both exercises right known from 80% right, and tells which are left to learn", async () => {
    const { publishFive, start, finish, standings } = await withLearner();
    const lessons = await publishFive();

    const completed = await finish(await start(), { Hai: 1, Bốn: 1 });

    expect(completed).toEqual({
      right: 8,
      total: 10,
      passed: true,
      known: 3,
      toLearn: [
        { slug: lessons[1].slug, title: "Hai" },
        { slug: lessons[3].slug, title: "Bốn" },
      ],
    });
    const known = { status: "not-started", completed: false, known: true };
    const unknown = { ...known, known: false };
    expect(await standings()).toEqual({ Một: known, Hai: unknown, Ba: known, Bốn: unknown, Năm: known });
  });

  it("makes no lesson known below 80%, and tells which to learn", async () => {
    const { publishFive, start, finish, knownTitles } = await withLearner();
    await publishFive();

    const completed = await finish(await start(), { Một: 1, Hai: 2 });

    expect(completed).toMatchObject({ right: 7, total: 10, passed: false, known: 0 });
    expect(completed.toLearn.map(({ title }) => title)).toEqual(["Một", "Hai"]);
    expect(await knownTitles()).toEqual([]);
  });

  it("leaves a completed lesson completed, not known", async () => {
    const { publishFive, start, finish, doLesson, standings } = await withLearner();
    const [first] = await publishFive();
    await doLesson(first.slug);

    expect(await finish(await start())).toMatchObject({ passed: true, known: 4, toLearn: [] });
    expect((await standings())["Một"]).toEqual({ status: "completed", completed: true, known: false });
  });

  it("keeps lessons known when a later test goes worse, and adds to them when one passes", async () => {
    const { publishFive, start, finish, knownTitles } = await withLearner();
    await publishFive();
    await finish(await start(), { Hai: 2 });
    expect(await knownTitles()).toEqual(["Một", "Ba", "Bốn", "Năm"]);

    await finish(await start(), { Một: 2, Hai: 2, Ba: 2 });
    expect(await knownTitles()).toEqual(["Một", "Ba", "Bốn", "Năm"]);

    await finish(await start(), { Một: 2 });
    expect(await knownTitles()).toEqual(["Một", "Hai", "Ba", "Bốn", "Năm"]);
  });

  it("does not tell to learn a lesson known or completed already, even when answered wrong", async () => {
    const { publishFive, start, finish, doLesson } = await withLearner();
    const lessons = await publishFive();
    await finish(await start(), { Hai: 1, Ba: 1 });
    await doLesson(lessons[1].slug);

    const completed = await finish(await start(), { Một: 1, Hai: 1, Ba: 1 });

    expect(completed).toMatchObject({ right: 7, passed: false, toLearn: [{ title: "Ba" }] });
  });

  it("lets a known lesson be practiced, and completed by a run that passes", async () => {
    const { publish, start, finish, doLesson, standings } = await withLearner();
    const { slug } = await publish("Một");
    await finish(await start());

    await doLesson(slug, 5);
    expect((await standings())["Một"]).toEqual({ status: "practiced", completed: false, known: true });
    await doLesson(slug, 6);
    expect((await standings())["Một"]).toEqual({ status: "completed", completed: true, known: false });
  });

  it("brings nothing to Grammar Review, and earns no lá", async () => {
    const { core, learnerId, publishFive, start, finish, wait } = await withLearner();
    await publishFive();
    const progress = await core.progress(learnerId);
    await finish(await start(), { Một: 2, Hai: 2 });

    expect(await core.xp(learnerId)).toMatchObject({ today: 0 });
    expect(await core.progress(learnerId)).toEqual(progress);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
  });

  it("puts first the groups to mix whose Grammar Points are all of known or completed lessons", async () => {
    const { core, learnerId, publish, start, finish, doLesson } = await withLearner();
    await publish("be", undefined, "A2", ["to-be"]);
    const simple = await publish("simple", undefined, "A2", ["present-simple"]);
    await publish("continuous", undefined, "A1", ["present-continuous"]);
    const suggested = async () => (await core.grammarMixes(learnerId)).map((mix) => [mix.code, mix.suggested]);

    await finish(await start("A1"));
    expect(await suggested()).toEqual([["be-hay-do", false], ["hien-tai-don-hay-tiep-dien", false]]);
    await doLesson(simple.slug);
    expect(await suggested()).toEqual([["hien-tai-don-hay-tiep-dien", true], ["be-hay-do", false]]);
  });
});

describe("Answering in a Placement Test", () => {
  it("refuses an exercise already answered, a test of another Learner, and a run of a lesson", async () => {
    const { core, learnerId, signUp, publish, start } = await withLearner();
    const { slug } = await publish("Một");
    const run = await start();
    const [{ id }] = run.exercises;
    await core.answerPlacementTest(learnerId, run.runId, id, answerTo(true));
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;
    const lessonRun = (await core.startGrammarRun(learnerId, slug))!;

    await expect(core.answerPlacementTest(learnerId, run.runId, id, answerTo(true))).rejects.toThrow(GrammarExerciseAnsweredError);
    await expect(core.answerPlacementTest(other, run.runId, id, answerTo(true))).rejects.toThrow(GrammarRunCancelledError);
    await expect(
      core.answerPlacementTest(learnerId, lessonRun.runId, lessonRun.exercises[0].id, answerTo(true)),
    ).rejects.toThrow(GrammarRunCancelledError);
  });

  it("is cancelled only when an Operator removes one of its exercises or changes its answer", async () => {
    const { publish, start } = await withLearner();
    const { edit } = await publish("Một");
    const run = await start();
    const asked = new Set(promptsOf(run));

    await edit((all) => all.filter(({ prompt }) => asked.has(prompt) || / 1\./.test(prompt)));
    expect(await start()).toEqual(run);
    await edit((all) => all.filter(({ id }) => id !== run.exercises[0].id));
    expect((await start()).runId).not.toBe(run.runId);
  });

  it("goes on to its end when a lesson is hidden, which is then not among those to learn", async () => {
    const { operator, publish, start, finish } = await withLearner();
    const { id } = await publish("Một");
    await publish("Hai");
    const run = await start();
    await operator.hideGrammarLesson(id);

    const completed = await finish(run, { Một: 1, Hai: 1 });

    expect(completed).toMatchObject({ right: 2, total: 4, passed: false });
    expect(completed.toLearn.map(({ title }) => title)).toEqual(["Hai"]);
  });
});

describe("The Placement Tests there are", () => {
  it("are one for each level with published lessons, with how many exercises, and whether one is under way", async () => {
    const { core, learnerId, publish, start, finish } = await withLearner();
    await publish("Khác", undefined, "B1");
    await publish("Một");
    await publish("Hai");
    const tests = (underWay: boolean) => [
      { level: "A1", total: 4, underWay },
      { level: "B1", total: 2, underWay: false },
    ];
    expect(await core.placementTests(learnerId)).toEqual(tests(false));

    const run = await start();
    // Opened alone, it is not begun.
    expect(await core.placementTests(learnerId)).toEqual(tests(false));
    await core.answerPlacementTest(learnerId, run.runId, run.exercises[0].id, answerTo(true));
    expect(await core.placementTests(learnerId)).toEqual(tests(true));

    await finish({ ...run, exercises: run.exercises.slice(1) });
    expect(await core.placementTests(learnerId)).toEqual(tests(false));
  });
});
