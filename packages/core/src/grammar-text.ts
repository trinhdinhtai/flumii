import type { GrammarExerciseInput } from "./grammar-lesson";
import { sentenceCovers, sentencesMatch } from "./sentence-match";

/** A run of an example sentence's English, bold when the grammar point is about it. */
export type ExamplePart = { text: string; bold: boolean };

const MARK = "**";

/**
 * The runs of `english`, split at its `**` marks: "She **is reading** a
 * book." is "She ", then "is reading" in bold, then " a book.". Null when
 * the marks are not paired.
 */
export function exampleParts(english: string): ExamplePart[] | null {
  const pieces = english.split(MARK);
  if (pieces.length % 2 === 0) return null;
  return pieces.map((text, i) => ({ text, bold: i % 2 === 1 })).filter((part) => part.text !== "");
}

/** What a lesson is about, as the path sums it up: the first sentence of its `explanation`'s first paragraph, without its marks, paired or not. */
export function lessonSummary(explanation: string): string {
  const first = explanationSections(explanation)
    .flatMap(({ blocks }) => blocks)
    .find((block) => block.kind === "paragraph");
  if (!first) return "";
  const paragraph = first.parts.map((part) => part.text).join("").replaceAll(MARK, "").replace(/\s+/g, " ").trim();
  return paragraph.split(/(?<=[.!?…])\s/)[0];
}

/** The sentence pattern a lesson teaches, as the path shows it: the first line of its `explanation`'s first formula, or null when it has none. */
export function lessonFormula(explanation: string): ExamplePart[] | null {
  const line = explanation.split(/\r?\n/).find((text) => text.startsWith("> "));
  const pattern = line?.slice(2).trim();
  return pattern ? boldRuns(pattern) : null;
}

/**
 * A piece of an explanation: a paragraph; a list, from lines starting
 * "- "; a list whose every item reads "left → right", as a table of
 * pairs ("I → **am**"); a formula, sentence patterns or model sentences,
 * from lines starting "> ", where "before → after" is a sentence rewritten;
 * or mistakes, from lines starting "✗ ", each a wrong sentence and, after
 * " → ", the right one ("✗ She very tall. → She **is** very tall."). A
 * mistake with no arrow has only its wrong sentence. Plain lines right
 * under a mistake, with no blank line between, say why it is wrong.
 */
export type ExplanationBlock =
  | { kind: "paragraph"; parts: ExamplePart[] }
  | { kind: "list"; items: ExamplePart[][] }
  | { kind: "pairs"; rows: { left: ExamplePart[]; right: ExamplePart[] }[] }
  | { kind: "formula"; rows: { from: ExamplePart[] | null; to: ExamplePart[] }[] }
  | { kind: "mistakes"; rows: { wrong: ExamplePart[]; right: ExamplePart[] | null; why: ExamplePart[] | null }[] };

type RunKind = "paragraph" | "list" | "formula" | "mistakes";
/** What a line starts with to begin a block of each kind but a paragraph. */
const PREFIXES: [string, RunKind][] = [
  ["- ", "list"],
  ["> ", "formula"],
  ["✗ ", "mistakes"],
];

/** A step of an explanation: a "## " line's heading, or none before the first one, with its blocks. */
export type ExplanationSection = { heading: string | null; blocks: ExplanationBlock[] };

const PAIR = /^(.+?)\s+→\s+(.+)$/;

/** `explanation` split into its steps and blocks. Lines of one kind, one after another, make one block. */
export function explanationSections(explanation: string): ExplanationSection[] {
  const sections: ExplanationSection[] = [{ heading: null, blocks: [] }];
  // Typed by `as`: TypeScript does not follow `close` setting it back to null.
  let run = null as { kind: RunKind; lines: string[]; notes: string[][] } | null;
  const close = () => {
    if (!run) return;
    sections.at(-1)!.blocks.push(toBlock(run.kind, run.lines, run.notes));
    run = null;
  };
  for (const raw of explanation.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      close();
      continue;
    }
    if (line.startsWith("## ")) {
      close();
      sections.push({ heading: line.slice(3).replaceAll(MARK, "").trim(), blocks: [] });
      continue;
    }
    const prefix = PREFIXES.find(([start]) => line.startsWith(start));
    const kind = prefix?.[1] ?? "paragraph";
    const text = prefix ? line.slice(prefix[0].length).trim() : line;
    if (run?.kind === "mistakes" && !prefix) {
      run.notes.at(-1)!.push(text);
      continue;
    }
    if (run?.kind !== kind) {
      close();
      run = { kind, lines: [], notes: [] };
    }
    run.lines.push(text);
    run.notes.push([]);
  }
  close();
  return sections.filter((section) => section.heading !== null || section.blocks.length > 0);
}

function toBlock(kind: RunKind, lines: string[], notes: string[][]): ExplanationBlock {
  if (kind === "mistakes") {
    return {
      kind,
      rows: lines.map((line, i) => {
        const pair = PAIR.exec(line);
        const why = notes[i].length > 0 ? boldRuns(notes[i].join(" ")) : null;
        return pair
          ? { wrong: boldRuns(pair[1]), right: boldRuns(pair[2]), why }
          : { wrong: boldRuns(line), right: null, why };
      }),
    };
  }
  if (kind === "formula") {
    return {
      kind,
      rows: lines.map((line) => {
        const pair = PAIR.exec(line);
        return pair ? { from: boldRuns(pair[1]), to: boldRuns(pair[2]) } : { from: null, to: boldRuns(line) };
      }),
    };
  }
  if (kind === "paragraph") return { kind, parts: boldRuns(lines.join("\n")) };
  const pairs = lines.map((line) => PAIR.exec(line));
  if (lines.length > 1 && pairs.every(Boolean)) {
    return { kind: "pairs", rows: pairs.map((pair) => ({ left: boldRuns(pair![1]), right: boldRuns(pair![2]) })) };
  }
  return { kind: "list", items: lines.map(boldRuns) };
}

/** Blocks of a step that belong together, under a label such as "Phủ định", or none before the first label. */
export type ExplanationGroup = { label: string | null; blocks: ExplanationBlock[] };

/**
 * The blocks of a step, grouped at each paragraph that opens with a bold
 * label ending in a colon ("**Phủ định:** thêm not."). The label leaves the
 * paragraph, which then opens with a capital, or goes when nothing else is in it.
 */
export function explanationGroups(blocks: ExplanationBlock[]): ExplanationGroup[] {
  const groups: ExplanationGroup[] = [{ label: null, blocks: [] }];
  for (const block of blocks) {
    const first = block.kind === "paragraph" ? block.parts[0] : undefined;
    if (block.kind !== "paragraph" || !first?.bold || !/\S:$/.test(first.text)) {
      groups.at(-1)!.blocks.push(block);
      continue;
    }
    const [, next, ...rest] = block.parts;
    const parts = next ? [{ ...next, text: next.text.trimStart() }, ...rest].filter((part) => part.text !== "") : [];
    if (parts.length > 0) parts[0] = { ...parts[0], text: parts[0].text[0].toLocaleUpperCase("vi") + parts[0].text.slice(1) };
    groups.push({ label: first.text.slice(0, -1), blocks: parts.length > 0 ? [{ kind: "paragraph", parts }] : [] });
  }
  return groups.filter((group) => group.label !== null || group.blocks.length > 0);
}

/** `english` as it is said: without its `**` marks. */
export function spokenExample(english: string): string {
  return english.replaceAll(MARK, "");
}

/**
 * An explanation tidied: NFC, one kind of line break, no spaces at the
 * ends of lines, at most one blank line between paragraphs, trimmed.
 */
export function tidyExplanation(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The runs of `text` as exampleParts splits them, or all of it plain when
 * its marks are not paired: an explanation, or an example saved before
 * marks were checked, still reads.
 */
export function boldRuns(text: string): ExamplePart[] {
  return exampleParts(text) ?? [{ text, bold: false }];
}

/** A gap in the prompt of a gap Grammar Exercise: two underscores or more, as in "She ___ here." */
const GAP = /_{2,}/g;

/** How many gaps the prompt of a gap Grammar Exercise has. */
export function gapCount(prompt: string): number {
  return prompt.match(GAP)?.length ?? 0;
}

/** What `prompt` says around its gaps: before the first, between each two, and after the last. */
export function textsAroundGaps(prompt: string): string[] {
  return prompt.split(GAP);
}

/** The text of `prompt` before and after its first gap; null when it has none. */
export function gapParts(prompt: string): { before: string; after: string } | null {
  const gap = new RegExp(GAP.source).exec(prompt);
  if (!gap) return null;
  return { before: prompt.slice(0, gap.index), after: prompt.slice(gap.index + gap[0].length) };
}

/**
 * A typed answer as it is written: lowercase, curly apostrophes made
 * straight, spaces collapsed, with no punctuation at its end. Two answers
 * alike in this form are written once. Grading is looser: see
 * matchedAnswer.
 */
export function typedAnswerKey(text: string): string {
  return orderPieceKey(text).replace(/[\s.,!?;:…]+$/u, "");
}

/**
 * The one of `answers` that `given` is, compared as sentencesMatch does,
 * or null when it is none. Of several, the one written like `given` comes first.
 */
export function matchedAnswer(given: string, answers: readonly string[]): string | null {
  const key = typedAnswerKey(given);
  return (
    answers.find((answer) => key !== "" && typedAnswerKey(answer) === key) ??
    answers.find((answer) => sentencesMatch(given, answer)) ??
    null
  );
}

/** A hint in a gap prompt, as "(be, phủ định)": no part of its sentence. */
const HINT = /\([^)]*\)/g;

/** Where a sentence of a prompt ends and the next begins: after its punctuation, or at the arrow to the sentence made from it. */
const SENTENCE_BREAK = /[.!?…]+["'”’]?\s+|\s*→\s*/g;

/** What a Learner may type for the sentence of a gap filled with `answer`: the whole prompt, or its sentence alone. */
function filledSentences(prompt: string, answer: string): string[] {
  const parts = gapParts(prompt);
  if (!parts) return [];
  const before = parts.before.replace(HINT, " ");
  const after = parts.after.replace(HINT, " ");
  const lastBreak = [...before.matchAll(SENTENCE_BREAK)].at(-1);
  const start = lastBreak ? before.slice(lastBreak.index + lastBreak[0].length) : before;
  const end = after.split(SENTENCE_BREAK)[0];
  return [before, start].flatMap((from) => [after, end].map((to) => `${from}${answer}${to}`));
}

/**
 * The accepted answer of a gap Grammar Exercise that `given` is, or null
 * when it is wrong. Right is the answer, or its sentence typed again with
 * the answer in it, compared as sentencesMatch does. Of several, the one
 * written like `given` comes first.
 */
export function matchedGapAnswer(
  given: string,
  { prompt, answers }: { prompt: string; answers: readonly string[] },
): string | null {
  const sentence = given.replace(HINT, " ");
  return (
    matchedAnswer(given, answers) ??
    answers.find((answer) => filledSentences(prompt, answer).some((filled) => sentencesMatch(sentence, filled))) ??
    null
  );
}

/**
 * A piece of a word order Grammar Exercise as pieces are compared:
 * lowercase, curly apostrophes made straight, spaces collapsed. Two pieces
 * alike in this form are the same piece wherever they go.
 */
export function orderPieceKey(piece: string): string {
  return piece
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .trim()
    .replace(/\s+/g, " ");
}

/** The pieces of `order`, keyed, as one sentence: two orders alike this way are one. */
export function orderKey(order: readonly string[]): string {
  return order.map(orderPieceKey).join(" ");
}

/** The right order of a word order Grammar Exercise that `given` reads as, compared as sentencesMatch does, or null when it is wrong. */
export function matchedOrder(given: readonly string[], orders: readonly string[][]): string[] | null {
  return orders.find((order) => sentencesMatch(given.join(" "), order.join(" "))) ?? null;
}

/** Whether `order` uses every piece of `pieces` once, as orderPieceKey compares them, and nothing else. */
export function usesEveryPiece(order: readonly string[], pieces: readonly string[]): boolean {
  const keyed = (list: readonly string[]) => list.map(orderPieceKey).sort().join("\n");
  return order.length === pieces.length && keyed(order) === keyed(pieces);
}

/** The longest answer a Learner may type: a whole sentence, with room to spare. */
export const TYPED_ANSWER_MAX = 300;

/** Whether `text`, typed as an answer, gives nothing to grade: it has no letter or digit. */
export function isTypedAnswerBlank(text: string): boolean {
  return !hasWords(text);
}

/** Whether `text` has a letter or digit: one that has none is at most punctuation, as the end of a sentence. */
export function hasWords(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text);
}

/**
 * The ids of the `saved` exercises of a published Grammar Lesson that
 * saving `next` over them removes or scores otherwise: the Grammar Runs
 * under way that have one of them are cancelled, and no others. Scored
 * otherwise is a new kind; a new right option, or new words for it; an
 * answer, sentence or correction no longer accepted; a sentence to judge
 * now correct, or no longer; a text with more or fewer gaps; word order
 * pieces, or a right order of them, changed or taken away; or pairs of
 * halves added, taken away, moved or put together otherwise, or a right half
 * with new words. New text elsewhere, a new accepted
 * answer or a new right order cancels nothing, and nor does writing one
 * otherwise that sentencesMatch takes for the same.
 * Exercises are told apart by id, so moving one, or adding another,
 * cancels nothing.
 */
export function exercisesCancellingRuns(
  saved: readonly (GrammarExerciseInput & { id: string })[],
  next: readonly GrammarExerciseInput[],
): string[] {
  return saved
    .filter((old) => {
      const now = next.find(({ id }) => id === old.id);
      return !now || !scoresAlike(old, now);
    })
    .map(({ id }) => id);
}

/** Whether `next`, in place of `old`, scores every answer `old` scored as `old` did, or one once wrong as right. */
function scoresAlike(old: GrammarExerciseInput, next: GrammarExerciseInput): boolean {
  if (old.kind === "choice") {
    return (
      next.kind === "choice" &&
      next.answer === old.answer &&
      orderPieceKey(next.options[next.answer] ?? "") === orderPieceKey(old.options[old.answer] ?? "")
    );
  }
  if (old.kind === "gap" || old.kind === "correction" || old.kind === "rewrite") {
    return next.kind === old.kind && acceptsAll(next.answers, old.answers);
  }
  if (old.kind === "cloze") {
    if (next.kind !== "cloze" || next.gaps.length !== old.gaps.length) return false;
    return old.gaps.every((answers, i) => acceptsAll(next.gaps[i], answers));
  }
  if (old.kind === "judge") {
    return next.kind === "judge" && next.correct === old.correct && (old.correct || acceptsAll(next.corrections, old.corrections));
  }
  if (old.kind === "matching") {
    if (next.kind !== "matching" || next.pairs.length !== old.pairs.length) return false;
    const alike = (a: string, b: string) => matchedAnswer(a, [b]) !== null;
    // Answers keep right halves by their place. A left one may be worded otherwise, but not trade places.
    return next.pairs.every(
      ({ left, right }, i) => alike(right, old.pairs[i].right) && !old.pairs.some((pair, j) => j !== i && alike(left, pair.left)),
    );
  }
  if (old.kind !== "order" || next.kind !== "order") return false;
  // Answers keep pieces by their place, so each must stay the piece it was.
  const [was, is] = [old, next].map(({ pieces }) => pieces.filter((piece) => piece.trim() !== ""));
  if (was.length !== is.length || !was.every((piece, i) => sameOrCovered(is[i], piece))) return false;
  return old.orders.every((order) => next.orders.some((right) => sameOrCovered(right.join(" "), order.join(" "))));
}

/** Whether a gap that accepts `next` still accepts every answer it did with `old`. */
function acceptsAll(next: readonly string[], old: readonly string[]): boolean {
  return old.every((answer) => next.some((accepted) => sentenceCovers(accepted, answer)));
}

/** Whether `next` is right for all `old` was: sentenceCovers, or the same text when it has no words, as a dash alone. */
function sameOrCovered(next: string, old: string): boolean {
  return orderPieceKey(next) === orderPieceKey(old) || sentenceCovers(next, old);
}
