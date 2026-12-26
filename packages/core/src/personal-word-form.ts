import { DEFINITION_MAX_LENGTH, tidyLine } from "./content-text";
import { PARTS_OF_SPEECH } from "./part-of-speech";
import type { PersonalWordInput } from "./personal-word";
import type { WordDraft } from "./word-writer";

/** The fields of a Personal Word, in the order a form asks for them. */
export const PERSONAL_WORD_FIELDS = [
  "term",
  "partOfSpeech",
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
  "definition",
  "definitionTranslation",
] as const satisfies (keyof PersonalWordInput)[];

/** The Personal Word whose fields `read` gives; a field that is no text is blank. */
export function personalWordFrom(read: (name: string) => unknown): Required<PersonalWordInput> {
  const text = (name: string) => {
    const value = read(name);
    return typeof value === "string" ? value : "";
  };
  return Object.fromEntries(
    PERSONAL_WORD_FIELDS.map((name) => [name, text(name)]),
  ) as Required<PersonalWordInput>;
}

/** What a Learner is told of each field that can be wrong, in the app and the Extension alike. */
export const PERSONAL_WORD_ERRORS = {
  term: "Hãy nhập từ.",
  partOfSpeech: "Hãy chọn loại từ.",
  meaning: "Hãy nhập nghĩa.",
  definition: `Hãy rút gọn định nghĩa tiếng Anh, tối đa ${DEFINITION_MAX_LENGTH} ký tự.`,
  definitionTranslation: `Hãy rút gọn định nghĩa tiếng Việt, tối đa ${DEFINITION_MAX_LENGTH} ký tự.`,
} as const;

/** A field of a Personal Word that can be wrong. */
export type PersonalWordProblem = keyof typeof PERSONAL_WORD_ERRORS;

/**
 * The fields of `word` that are wrong, in the order of the form: a blank term
 * or meaning, a part of speech that is not one of PARTS_OF_SPEECH, and a
 * Definition longer than DEFINITION_MAX_LENGTH once tidied.
 */
export function personalWordProblems(word: PersonalWordInput): PersonalWordProblem[] {
  const tooLong = (text = "") => tidyLine(text).length > DEFINITION_MAX_LENGTH;
  const wrong: Record<PersonalWordProblem, boolean> = {
    term: !tidyLine(word.term),
    partOfSpeech: !PARTS_OF_SPEECH.includes(tidyLine(word.partOfSpeech)),
    meaning: !tidyLine(word.meaning),
    definition: tooLong(word.definition),
    definitionTranslation: tooLong(word.definitionTranslation),
  };
  return (Object.keys(wrong) as PersonalWordProblem[]).filter((field) => wrong[field]);
}

/**
 * What a form that holds `now` holds once AI gave `drafts`, one or more: the
 * draft for the part of speech picked, else the first, around the fields the
 * Learner wrote in, named by `typed`. An example of theirs keeps the
 * translation beside it, as the draft's is of another sentence.
 */
export function wordFromDrafts(
  drafts: WordDraft[],
  now: Required<PersonalWordInput>,
  typed: ReadonlySet<string>,
): Required<PersonalWordInput> {
  const draft = drafts.find(({ partOfSpeech }) => partOfSpeech === now.partOfSpeech) ?? drafts[0];
  const word: Required<PersonalWordInput> = { ...draft };
  for (const name of PERSONAL_WORD_FIELDS) {
    if (name !== "term" && name !== "partOfSpeech" && typed.has(name) && now[name]) word[name] = now[name];
  }
  if (typed.has("example") && now.example) word.exampleTranslation = now.exampleTranslation;
  return word;
}
