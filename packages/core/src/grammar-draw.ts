import type { GrammarExerciseDifficulty, GrammarExerciseInput } from "./grammar-lesson";

/** How many Grammar Exercises a Grammar Run draws. */
export const RUN_EXERCISES = 8;

/** How many Grammar Exercises a bank should have, so that runs keep having new ones. */
export const BANK_EXERCISES = 40;

/** The kinds of Grammar Exercise a Learner's first Grammar Run of a lesson is made of. */
export const FIRST_RUN_KINDS: readonly GrammarExerciseInput["kind"][] = ["choice", "gap", "order", "judge", "matching"];

/** How many exercises of each difficulty, 1 to 3, a run draws when the bank has them. */
const FIRST_RUN_MIX: Counts = [4, 4, 0];
const LATER_RUN_MIX: Counts = [2, 3, 3];

/** How many exercises of one kind a run draws at most, while the bank allows it. */
const KIND_CAP = 2;

/** How many of something there are of each difficulty, 1 to 3. */
type Counts = readonly [number, number, number];

/** What drawing needs to know of a Grammar Exercise. */
type Drawable = { id: string; kind: string; difficulty: GrammarExerciseDifficulty };

/** What a Learner has done, for a new run of a lesson, a group of Grammar Points or a level to be drawn by. */
export type GrammarRunHistory = {
  /** Whether they have completed no run of it yet. */
  first: boolean;
  /** When they last met each exercise in a run of any kind, by id; those never met are left out. */
  metAt: ReadonlyMap<string, Date>;
  /** The exercises of their latest completed run. */
  previous: ReadonlySet<string>;
};

/** Whether a Learner's first Grammar Run of a lesson may have `exercise`. */
export function fitsFirstRun({ kind, difficulty }: Pick<Drawable, "kind" | "difficulty">): boolean {
  return difficulty <= 2 && (FIRST_RUN_KINDS as readonly string[]).includes(kind);
}

/**
 * The exercises of a new Grammar Run, easiest first: RUN_EXERCISES drawn
 * from `bank`, or all that fit when there are fewer. They keep to the mix
 * of difficulties of a first or a later run, the nearest difficulty
 * filling in for one that runs short, and to KIND_CAP of a kind. Those
 * never met come first, then those met longest ago. The `previous` run's
 * are left out; a small bank first goes over the cap, then has as few of
 * them as will do. `random` gives numbers from 0 up to 1.
 */
export function drawExercises<E extends Drawable>(
  bank: readonly E[],
  { first, metAt, previous }: GrammarRunHistory,
  random: () => number,
): E[] {
  const pool = first ? bank.filter(fitsFirstRun) : bank;
  const size = Math.min(RUN_EXERCISES, pool.length);
  const repeats = Math.max(0, size - pool.filter(({ id }) => !previous.has(id)).length);

  const times = [...new Set(pool.flatMap(({ id }) => metAt.get(id)?.getTime() ?? []))].sort((a, b) => a - b);
  const candidates = pool.map((exercise): Candidate<E> => {
    const met = metAt.get(exercise.id);
    // One met costs more than any difference in how long ago, so as few as can be are drawn.
    const age = met ? times.length * RUN_EXERCISES + times.indexOf(met.getTime()) + 1 : 0;
    return {
      exercise,
      cost:
        (previous.has(exercise.id) ? REPEAT_COST : 0) +
        age +
        // Too little to matter but between exercises alike in all the rest.
        random() / (2 * RUN_EXERCISES),
    };
  });

  const mix = first ? FIRST_RUN_MIX : LATER_RUN_MIX;
  for (let cap = KIND_CAP; cap <= size; cap++) {
    const drawn = cheapest(candidates, size, mix, cap);
    if (drawn && drawn.filter(({ id }) => previous.has(id)).length === repeats) return easiestFirst(drawn, random);
  }
  return easiestFirst(pool, random);
}

/** The easiest a Grammar Exercise of a Mixed Grammar Run may be. */
export const MIXED_RUN_MIN_DIFFICULTY = 2;

/**
 * The exercises of a new Mixed Grammar Run, easiest first: RUN_EXERCISES
 * drawn from `banks`, one of each Grammar Point, or all when there are
 * fewer. The points take turns, in a random order, so each has as many as
 * the others while its bank lasts. At its turn a point gives one not in the
 * `previous` run if it can, then one of a kind drawn less than KIND_CAP
 * times, then one never met, or met longest ago. `random` gives numbers
 * from 0 up to 1.
 */
export function drawMixedExercises<E extends Drawable>(
  banks: readonly (readonly E[])[],
  { metAt, previous }: Pick<GrammarRunHistory, "metAt" | "previous">,
  random: () => number,
): E[] {
  // Shuffled first, so that sorting leaves those alike in all the rest in a random order.
  const left = shuffled(banks, random).map((bank) => shuffled(bank, random));
  const drawn: E[] = [];
  const rank = ({ id, kind }: E) => [
    Number(previous.has(id)),
    Number(drawn.filter((other) => other.kind === kind).length >= KIND_CAP),
    metAt.get(id)?.getTime() ?? 0,
  ];
  while (drawn.length < RUN_EXERCISES && left.some((bank) => bank.length > 0)) {
    for (const bank of left) {
      if (bank.length === 0 || drawn.length === RUN_EXERCISES) continue;
      bank.sort((a, b) => compareRanks(rank(a), rank(b)));
      drawn.push(bank.shift()!);
    }
  }
  return easiestFirst(drawn, random);
}

/** How many exercises a Placement Test asks of each Grammar Lesson. */
export const PLACEMENT_EXERCISES_PER_LESSON = 2;

/** The difficulties a Placement Test takes a lesson's exercises from, each when those before it run short: harder ones first, as an easy one shows less. */
const PLACEMENT_DIFFICULTIES: readonly GrammarExerciseDifficulty[] = [2, 3, 1];

/**
 * The exercises of a new Placement Test, easiest first, those of one
 * lesson not together: PLACEMENT_EXERCISES_PER_LESSON from each of `banks`,
 * one of each lesson, by PLACEMENT_DIFFICULTIES. Of one difficulty, those
 * not in the `previous` test come first, then those never met, or met
 * longest ago. A lesson with too few exercises to show it is known is left
 * out. `random` gives numbers from 0 up to 1.
 */
export function drawPlacementExercises<E extends Drawable>(
  banks: readonly (readonly E[])[],
  { metAt, previous }: Pick<GrammarRunHistory, "metAt" | "previous">,
  random: () => number,
): E[] {
  const rank = ({ id, difficulty }: E) => [
    PLACEMENT_DIFFICULTIES.indexOf(difficulty),
    Number(previous.has(id)),
    metAt.get(id)?.getTime() ?? 0,
  ];
  const drawn = banks
    .filter((bank) => bank.length >= PLACEMENT_EXERCISES_PER_LESSON)
    .flatMap((bank) =>
      shuffled(bank, random)
        .sort((a, b) => compareRanks(rank(a), rank(b)))
        .slice(0, PLACEMENT_EXERCISES_PER_LESSON),
    );
  return easiestFirst(drawn, random);
}

/** Orders two ranks by the first number they differ in. */
function compareRanks(a: number[], b: number[]): number {
  const at = a.findIndex((value, i) => value !== b[i]);
  return at === -1 ? 0 : a[at] - b[at];
}

/** `items` in a random order. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

type Candidate<E> = { exercise: E; /** The less, the sooner it is drawn. */ cost: number };

/** What drawing an exercise of the previous run costs: more than any mix of difficulties. */
const REPEAT_COST = 1e9;
/** What each step away from the mix of difficulties costs: more than any exercises met before. */
const MIX_COST = 1e6;

/**
 * The `size` of `candidates` that cost least in all, with at most `cap` of
 * a kind; null when there are not enough. Goes kind by kind, keeping the
 * cheapest way to reach each count of exercises by difficulty.
 */
function cheapest<E extends Drawable>(
  candidates: Candidate<E>[],
  size: number,
  mix: Counts,
  cap: number,
): E[] | null {
  type Way = { counts: Counts; cost: number; drawn: E[] };
  let ways = new Map<string, Way>([["0,0,0", { counts: [0, 0, 0], cost: 0, drawn: [] }]]);
  for (const kind of new Set(candidates.map(({ exercise }) => exercise.kind))) {
    const [easy, medium, hard] = ([1, 2, 3] as const).map((difficulty) =>
      candidates
        .filter(({ exercise }) => exercise.kind === kind && exercise.difficulty === difficulty)
        .sort((a, b) => a.cost - b.cost)
        .slice(0, cap),
    );
    const next = new Map<string, Way>();
    for (const way of ways.values()) {
      const room = Math.min(cap, size - sum(way.counts));
      for (let a = 0; a <= Math.min(room, easy.length); a++) {
        for (let b = 0; b <= Math.min(room - a, medium.length); b++) {
          for (let c = 0; c <= Math.min(room - a - b, hard.length); c++) {
            const added = [...easy.slice(0, a), ...medium.slice(0, b), ...hard.slice(0, c)];
            const counts: Counts = [way.counts[0] + a, way.counts[1] + b, way.counts[2] + c];
            const cost = added.reduce((total, candidate) => total + candidate.cost, way.cost);
            const known = next.get(counts.join());
            if (known && known.cost <= cost) continue;
            next.set(counts.join(), { counts, cost, drawn: [...way.drawn, ...added.map(({ exercise }) => exercise)] });
          }
        }
      }
    }
    ways = next;
  }
  const full = [...ways.values()]
    .filter(({ counts }) => sum(counts) === size)
    .map(({ counts, cost, drawn }) => ({ drawn, cost: cost + MIX_COST * stepsFrom(mix, counts) }));
  return full.length === 0 ? null : full.reduce((best, way) => (way.cost < best.cost ? way : best)).drawn;
}

function sum(counts: Counts): number {
  return counts[0] + counts[1] + counts[2];
}

/** How many difficulties up or down, in all, the exercises of `counts` are from those of `mix`. */
function stepsFrom(mix: Counts, counts: Counts): number {
  return Math.abs(counts[0] - mix[0]) + Math.abs(counts[0] + counts[1] - mix[0] - mix[1]);
}

/** `exercises` by difficulty, those of one difficulty in a random order. */
function easiestFirst<E extends Drawable>(exercises: readonly E[], random: () => number): E[] {
  return exercises
    .map((exercise) => ({ exercise, at: exercise.difficulty + random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ exercise }) => exercise);
}
