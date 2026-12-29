import { randomInt } from "node:crypto";
import type { GrammarAnswerRow, GrammarExerciseDataRow } from "@flumii/db/schema";
import { tidyLine } from "./content-text";
import { isTypedAnswerBlank, matchedAnswer, matchedGapAnswer, matchedOrder } from "./grammar-text";

/**
 * What a Learner answers to a Grammar Exercise: to a multiple choice one,
 * the option chosen, as shown to them, from 0; to a gap one, what they
 * typed in the gap; to an error correction or rewriting one, the whole
 * sentence they typed; to a word order one, every piece in the order they
 * put them, each as shown to them, from 0; to a cloze one, what they typed
 * in each gap of the text, in order; to a right-or-wrong one, whether they
 * judge its sentence correct, with the whole sentence corrected when not; to
 * a matching one, for each left half in order, the right half matched with
 * it, as shown to them, from 0.
 */
export type GrammarAnswer =
  | { kind: "choice"; option: number }
  | { kind: "gap" | "correction" | "rewrite"; text: string }
  | { kind: "order"; pieces: number[] }
  | { kind: "cloze"; texts: string[] }
  | GrammarJudgeAnswer
  | { kind: "matching"; matches: number[] };

/** What a Learner answers to a right-or-wrong Grammar Exercise. */
type GrammarJudgeAnswer = { kind: "judge"; judged: true } | { kind: "judge"; judged: false; text: string };

/** How an answered multiple choice Grammar Exercise went, its options numbered as shown to the Learner. */
export type GrammarChoiceAnswered = {
  chosen: number;
  right: boolean;
  /** The right option. */
  answer: number;
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How a Grammar Exercise answered by typing went. */
export type GrammarTypedAnswered = {
  /** What the Learner typed, tidied. */
  given: string;
  right: boolean;
  /** Every answer accepted, the main one first. */
  answers: string[];
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How an answered word order Grammar Exercise went. */
export type GrammarOrderAnswered = {
  /** The pieces in the order the Learner put them. */
  given: string[];
  right: boolean;
  /** Every right order of the pieces, the main one first. */
  orders: string[][];
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How an answered cloze Grammar Exercise went. */
export type GrammarClozeAnswered = {
  /** Whether every gap is right. */
  right: boolean;
  /** Each gap: what the Learner typed in it, tidied, whether that is right, and every answer accepted, the main one first. */
  gaps: { given: string; right: boolean; answers: string[] }[];
  /** Why the answers are right, in Vietnamese. */
  explanation: string;
};

/** How an answered right-or-wrong Grammar Exercise went. */
export type GrammarJudgeAnswered = {
  /** Whether the Learner judged the sentence correct. */
  judged: boolean;
  /** Their correction, tidied; null when they judged the sentence correct. */
  given: string | null;
  /** Whether they judged it as it is and, when it is wrong, corrected it right. */
  right: boolean;
  /** Whether the sentence is correct. */
  correct: boolean;
  /** Every correction accepted, the main one first; none when the sentence is correct. */
  corrections: string[];
  /** Why, in Vietnamese. */
  explanation: string;
};

/** How an answered matching Grammar Exercise went. */
export type GrammarMatchingAnswered = {
  /** Whether every pair is right. */
  right: boolean;
  /** Each left half in order: the right half the Learner matched it with, whether that is right, and the one that goes with it. */
  pairs: { left: string; given: string; right: boolean; answer: string }[];
  /** Why the pairs are right, in Vietnamese. */
  explanation: string;
};

/** How an answered Grammar Exercise went. */
export type GrammarAnswered =
  | GrammarChoiceAnswered
  | GrammarTypedAnswered
  | GrammarOrderAnswered
  | GrammarClozeAnswered
  | GrammarJudgeAnswered
  | GrammarMatchingAnswered;

/**
 * A Grammar Exercise as a Learner is asked it: a multiple choice one with
 * its options in the order it shows them; a gap, cloze or
 * right-or-wrong one, its prompt alone;
 * an error correction one, its wrong sentence as the prompt; a rewriting
 * one, its sentence as the prompt and what to do with it; a word order
 * one with its pieces in the order it shows them and the punctuation
 * that ends the sentence; or a matching one with its left halves, and its
 * right ones in the order it shows them.
 */
export type GrammarExerciseToDo = { id: string; prompt: string } & (
  | { kind: "choice"; options: string[]; /** How it went; null until answered. */ answered: GrammarChoiceAnswered | null }
  | { kind: "gap"; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "correction"; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "rewrite"; instruction: string; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "cloze"; /** How it went; null until answered. */ answered: GrammarClozeAnswered | null }
  | { kind: "judge"; /** How it went; null until answered. */ answered: GrammarJudgeAnswered | null }
  | {
      kind: "matching";
      lefts: string[];
      rights: string[];
      /** How it went; null until answered. */
      answered: GrammarMatchingAnswered | null;
    }
  | {
      kind: "order";
      pieces: string[];
      end: string;
      /** How it went; null until answered. */
      answered: GrammarOrderAnswered | null;
    }
);

/** Thrown when an exercise already answered in a Grammar Run is answered again. */
export class GrammarExerciseAnsweredError extends Error {
  constructor() {
    super("This Grammar Exercise is already answered in this Grammar Run");
    this.name = "GrammarExerciseAnsweredError";
  }
}

/** What showing a Grammar Exercise and marking an answer to it need. */
export type GrammarExerciseToMark = { id: string; prompt: string; data: GrammarExerciseDataRow; explanation: string };

/** An answer as kept, with whether it was right when given. */
export type GrammarAnswerKept = { answer: GrammarAnswerRow; right: boolean };

/**
 * The order to show the options, pieces or right halves of an exercise in,
 * as indexes into them, at random; null when it has none to shuffle.
 */
export function shuffleFor(data: GrammarExerciseDataRow): number[] | null {
  if (data.kind === "choice") return shuffled(data.options.length);
  if (data.kind === "order") return unsolvedShuffle(data);
  if (data.kind === "matching") return unmatchedShuffle(data.pairs.length);
  return null;
}

/**
 * `exercise` as a Learner is asked it, what it shuffles in the order
 * `shuffle`, with how the answer kept for it went, if any. The right answer
 * is told only once it is answered.
 */
export function exerciseToDo(
  exercise: GrammarExerciseToMark,
  shuffle: number[] | undefined,
  answer: GrammarAnswerKept | undefined,
): GrammarExerciseToDo {
  const { id, prompt, data, explanation } = exercise;
  if (data.kind === "gap" || data.kind === "correction" || data.kind === "rewrite") {
    const given = answer?.answer.kind === data.kind ? answer.answer.text : null;
    const answered = given === null ? null : { given, right: answer!.right, answers: data.answers, explanation };
    if (data.kind === "rewrite") return { id, kind: data.kind, prompt, instruction: data.instruction, answered };
    return { id, kind: data.kind, prompt, answered };
  }
  if (data.kind === "order") {
    const order = orderOf(shuffle, data.pieces.length);
    const put = answer?.answer.kind === "order" ? answer.answer.pieces : null;
    return {
      id,
      kind: "order",
      prompt,
      pieces: order.map((i) => data.pieces[i]),
      end: data.end,
      answered: put === null ? null : orderAnswered(data, put, explanation, answer!.right),
    };
  }
  if (data.kind === "cloze") {
    const kept = answer?.answer.kind === "cloze" ? answer.answer : null;
    return {
      id,
      kind: "cloze",
      prompt,
      answered: kept && clozeAnswered(data.gaps, kept.texts, kept.rights, explanation),
    };
  }
  if (data.kind === "judge") {
    const kept = answer?.answer.kind === "judge" ? answer.answer : null;
    return { id, kind: "judge", prompt, answered: kept && judgeAnswered(data, kept, explanation, answer!.right) };
  }
  if (data.kind === "matching") {
    const order = orderOf(shuffle, data.pairs.length);
    const matches = answer?.answer.kind === "matching" ? answer.answer.matches : null;
    return {
      id,
      kind: "matching",
      prompt,
      lefts: data.pairs.map(({ left }) => left),
      rights: order.map((i) => data.pairs[i].right),
      answered: matches && matchingAnswered(data.pairs, matches, explanation),
    };
  }
  const order = orderOf(shuffle, data.options.length);
  const option = answer?.answer.kind === "choice" ? answer.answer.option : null;
  return {
    id,
    kind: "choice",
    prompt,
    options: order.map((i) => data.options[i]),
    answered: option === null ? null : choiceAnswered(order, data.answer, explanation, option, answer!.right),
  };
}

/**
 * Marks `answer` to `exercise`, what it shuffles shown in the order
 * `shuffle`: what to keep of it, and how it went. Throws when it does not
 * answer an exercise of its kind, or is blank.
 */
export function markAnswer(
  exercise: GrammarExerciseToMark,
  shuffle: number[] | undefined,
  answer: GrammarAnswer,
): { kept: GrammarAnswerKept; answered: GrammarAnswered } {
  const { prompt, data, explanation } = exercise;
  let saving: GrammarAnswerKept;
  let result: GrammarAnswered;
  if (data.kind === "gap" || data.kind === "correction" || data.kind === "rewrite") {
    if (answer.kind !== data.kind) throw new GrammarAnswerKindError(answer.kind, data.kind);
    const given = tidyLine(answer.text);
    if (isTypedAnswerBlank(given)) throw new Error("A Grammar Exercise answered by typing cannot be answered blank");
    const matched =
      data.kind === "gap" ? matchedGapAnswer(given, { prompt, answers: data.answers }) : matchedAnswer(given, data.answers);
    const right = matched !== null;
    saving = { answer: { kind: data.kind, text: given }, right };
    result = { given, right, answers: data.answers, explanation };
  } else if (data.kind === "order") {
    if (answer.kind !== "order") throw new GrammarAnswerKindError(answer.kind, data.kind);
    const order = orderOf(shuffle, data.pieces.length);
    const shown = answer.pieces;
    if (!hasEachOnce(shown, order.length)) {
      throw new Error("A word order Grammar Exercise is answered with every piece, once each");
    }
    const pieces = shown.map((i) => order[i]);
    const given = pieces.map((i) => data.pieces[i]);
    const right = isRightOrder(data, given);
    saving = { answer: { kind: "order", pieces }, right };
    result = orderAnswered(data, pieces, explanation, right);
  } else if (data.kind === "cloze") {
    if (answer.kind !== "cloze") throw new GrammarAnswerKindError(answer.kind, data.kind);
    const texts = answer.texts.map(tidyLine);
    if (texts.length !== data.gaps.length) {
      throw new Error("A cloze Grammar Exercise is answered with a text for every gap");
    }
    if (texts.some(isTypedAnswerBlank)) throw new Error("A cloze Grammar Exercise cannot have a gap left blank");
    const rights = data.gaps.map((answers, i) => matchedAnswer(texts[i], answers) !== null);
    const answered = clozeAnswered(data.gaps, texts, rights, explanation);
    saving = { answer: { kind: "cloze", texts, rights }, right: answered.right };
    result = answered;
  } else if (data.kind === "judge") {
    if (answer.kind !== "judge") throw new GrammarAnswerKindError(answer.kind, data.kind);
    const given: GrammarJudgeAnswer = answer.judged
      ? { kind: "judge", judged: true }
      : { kind: "judge", judged: false, text: tidyLine(answer.text) };
    if (!given.judged && isTypedAnswerBlank(given.text)) {
      throw new Error("A sentence judged wrong cannot have its correction left blank");
    }
    const right = given.judged ? data.correct : matchedAnswer(given.text, data.corrections) !== null;
    saving = { answer: given, right };
    result = judgeAnswered(data, given, explanation, right);
  } else if (data.kind === "matching") {
    if (answer.kind !== "matching") throw new GrammarAnswerKindError(answer.kind, data.kind);
    const order = orderOf(shuffle, data.pairs.length);
    if (!hasEachOnce(answer.matches, order.length)) {
      throw new Error("A matching Grammar Exercise is answered with a right half for every left one, once each");
    }
    const matches = answer.matches.map((i) => order[i]);
    const answered = matchingAnswered(data.pairs, matches, explanation);
    saving = { answer: { kind: "matching", matches }, right: answered.right };
    result = answered;
  } else {
    if (answer.kind !== "choice") throw new GrammarAnswerKindError(answer.kind, data.kind);
    const shown = answer.option;
    const order = orderOf(shuffle, data.options.length);
    if (!Number.isInteger(shown) || shown < 0 || shown >= order.length) {
      throw new Error(`No option ${shown} in this Grammar Exercise`);
    }
    const option = order[shown];
    const right = option === data.answer;
    saving = { answer: { kind: "choice", option }, right };
    result = choiceAnswered(order, data.answer, explanation, option, right);
  }
  return { kept: saving, answered: result };
}

/** The numbers 0 to `n` - 1 in a random order. */
function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** How many shuffles a run tries before it gives up looking for one not already a right order. */
const SHUFFLE_TRIES = 20;

/**
 * The pieces of a word order exercise in a random order that is not a
 * right one already, so there is something to do. Pieces that can only be
 * put right, as "the / the", are shown in any order.
 */
function unsolvedShuffle(data: OrderData): number[] {
  let order = shuffled(data.pieces.length);
  for (let i = 1; i < SHUFFLE_TRIES && isRightOrder(data, order.map((j) => data.pieces[j])); i++) {
    order = shuffled(data.pieces.length);
  }
  return order;
}

/**
 * The numbers 0 to `n` - 1 in a random order other than their own, in
 * which the right halves of a matching exercise would face their left ones.
 */
function unmatchedShuffle(n: number): number[] {
  const order = shuffled(n);
  return order.every((i, at) => i === at) ? [...order.slice(1), order[0]] : order;
}

/** Whether `numbers` are 0 to `n` - 1, each once, in any order. */
function hasEachOnce(numbers: number[], n: number): boolean {
  return (
    numbers.length === n && new Set(numbers).size === n && numbers.every((i) => Number.isInteger(i) && i >= 0 && i < n)
  );
}

/** Whether `pieces`, as texts, read as one of the right orders of a word order exercise. */
function isRightOrder(data: OrderData, pieces: string[]): boolean {
  return matchedOrder(pieces, data.orders) !== null;
}

type OrderData = Extract<GrammarExerciseDataRow, { kind: "order" }>;

/** Thrown when an answer is not of the kind its Grammar Exercise is. */
class GrammarAnswerKindError extends Error {
  constructor(answer: string, exercise: string) {
    super(`A ${answer} answer is not of the kind of this ${exercise} Grammar Exercise`);
  }
}

/**
 * The order the `n` options, pieces or right halves of an exercise are shown
 * in, as indexes into them. With no order `kept` for them, or one that no
 * longer fits, they are shown as written.
 */
function orderOf(kept: number[] | undefined, n: number): number[] {
  if (kept && hasEachOnce(kept, n)) return kept;
  return Array.from({ length: n }, (_, i) => i);
}

/**
 * How a multiple choice exercise, its right option `answer`, went with
 * `option` chosen, both as written; numbered as `order` shows them.
 */
function choiceAnswered(
  order: number[],
  answer: number,
  explanation: string,
  option: number,
  right: boolean,
): GrammarChoiceAnswered {
  return { chosen: order.indexOf(option), right, answer: order.indexOf(answer), explanation };
}

/** How a word order exercise went with its pieces put at `pieces`, as written. */
function orderAnswered(
  data: OrderData,
  pieces: number[],
  explanation: string,
  right: boolean,
): GrammarOrderAnswered {
  return { given: pieces.map((i) => data.pieces[i]), right, orders: data.orders, explanation };
}

/**
 * How a cloze exercise went with `texts` typed in its `gaps`, `rights`
 * telling which were right when it was answered: an answer accepted since
 * makes none of them right.
 */
function clozeAnswered(
  gaps: string[][],
  texts: string[],
  rights: boolean[],
  explanation: string,
): GrammarClozeAnswered {
  return {
    right: rights.every(Boolean),
    gaps: gaps.map((answers, i) => ({ given: texts[i], right: rights[i], answers })),
    explanation,
  };
}

/** How a right-or-wrong exercise went with the answer `given`. */
function judgeAnswered(
  { correct, corrections }: Extract<GrammarExerciseDataRow, { kind: "judge" }>,
  given: GrammarJudgeAnswer,
  explanation: string,
  right: boolean,
): GrammarJudgeAnswered {
  return { judged: given.judged, given: given.judged ? null : given.text, right, correct, corrections, explanation };
}

/** How a matching exercise went with the left half of each of its `pairs` matched with the right half of the pair `matches` tells. */
function matchingAnswered(
  pairs: { left: string; right: string }[],
  matches: number[],
  explanation: string,
): GrammarMatchingAnswered {
  return {
    right: matches.every((match, i) => match === i),
    pairs: pairs.map(({ left, right }, i) => ({ left, given: pairs[matches[i]].right, right: matches[i] === i, answer: right })),
    explanation,
  };
}
