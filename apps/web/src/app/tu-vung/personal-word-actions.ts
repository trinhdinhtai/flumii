"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import {
  AiNotConfiguredError,
  DEFINITION_MAX_LENGTH,
  MAX_DRAFTED_TERM_LENGTH,
  WordDraftFailedError,
  WordDraftLimitError,
  WordDraftNoneError,
  WordDraftTermError,
  WORD_DRAFTS_PER_DAY,
  type WordDraft,
  PersonalWordInputError,
  PersonalWordNotFoundError,
  WordExistsError,
  WordListNotFoundError,
  type PersonalWordInput,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

/** A Word the Learner could save instead of writing the same one again. */
export type ExistingWord = {
  id: string;
  term: string;
  partOfSpeech: string;
  meaning: string;
  /** Whether it is one of the Learner's own Personal Words, not a Library Word. */
  mine: boolean;
};

export type PersonalWordFormState = {
  error: string | null;
  /** Set when the library or the Learner has the Word already. */
  existing?: ExistingWord;
  /** What the Learner sent, to show again when it could not be written. */
  values?: PersonalWordInput;
};

/** What each field is called, and what is wrong when it is refused. */
const FIELD_ERRORS = {
  term: { name: "từ", tooLong: false },
  partOfSpeech: { name: "loại từ", tooLong: false },
  meaning: { name: "nghĩa", tooLong: false },
  definition: { name: "định nghĩa tiếng Anh", tooLong: true },
  definitionTranslation: { name: "định nghĩa tiếng Việt", tooLong: true },
} as const;

function checkId(id: unknown): asserts id is string {
  if (typeof id !== "string") throw new Error("Invalid id");
}

function inputFrom(formData: FormData): PersonalWordInput {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    term: text("term"),
    partOfSpeech: text("partOfSpeech"),
    meaning: text("meaning"),
    ipaUk: text("ipaUk"),
    ipaUs: text("ipaUs"),
    example: text("example"),
    exampleTranslation: text("exampleTranslation"),
    definition: text("definition"),
    definitionTranslation: text("definitionTranslation"),
  };
}

/** What to tell the Learner when a Personal Word could not be written. */
function stateFor(error: unknown): PersonalWordFormState {
  if (error instanceof PersonalWordInputError) {
    const fields = error.fields.map((f) => FIELD_ERRORS[f]);
    const names = (tooLong: boolean) =>
      fields.filter((f) => f.tooLong === tooLong).map((f) => f.name).join(", ");
    const missing = names(false);
    const tooLong = names(true);
    return {
      error: [
        missing && `Hãy nhập ${missing}.`,
        tooLong && `Hãy rút gọn ${tooLong}, tối đa ${DEFINITION_MAX_LENGTH} ký tự.`,
      ]
        .filter(Boolean)
        .join(" "),
    };
  }
  if (error instanceof WordExistsError) {
    const { id, term, partOfSpeech, meaning } = error.word;
    return {
      error: error.mine ? "Bạn đã thêm từ này rồi." : "Thư viện đã có từ này.",
      existing: { id, term, partOfSpeech, meaning, mine: error.mine },
    };
  }
  if (error instanceof WordListNotFoundError) {
    return { error: "Không tìm thấy danh sách này." };
  }
  if (error instanceof PersonalWordNotFoundError) {
    return { error: "Không tìm thấy từ này." };
  }
  throw error;
}

/** How long saving a Personal Word waits for its audio before answering, in ms. */
const AUDIO_WAIT_MS = 3000;

/**
 * Makes the Word's missing audio, waiting up to AUDIO_WAIT_MS so the page
 * the Learner sees next usually has it. Audio that takes longer is finished
 * once the Learner has the answer; the Word works without it.
 */
async function makeAudioSoon(wordId: string) {
  const audio = core.generateWordAudio([wordId]);
  after(() => audio);
  await Promise.race([
    audio.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, AUDIO_WAIT_MS)),
  ]);
}

/** Writes a Personal Word into the Learner's list `listId`. */
export async function addPersonalWordAction(
  listId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(listId);
  const { learner } = await requireLearner();
  const input = inputFrom(formData);
  let wordId: string;
  try {
    wordId = await core.addPersonalWord(learner.id, listId, input);
  } catch (error) {
    return { ...stateFor(error), values: input };
  }
  await makeAudioSoon(wordId);
  refresh();
  return { error: null };
}

/** Changes the Learner's Personal Word `wordId`; its Card stays. */
export async function editPersonalWordAction(
  wordId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  const input = inputFrom(formData);
  try {
    await core.editPersonalWord(learner.id, wordId, input);
  } catch (error) {
    return { ...stateFor(error), values: input };
  }
  // A new term lost its audio; it is made again.
  await makeAudioSoon(wordId);
  refresh();
  return { error: null };
}

/** Deletes the Learner's Personal Word `wordId`, from every list, with its Card. */
export async function deletePersonalWordAction(wordId: string): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  try {
    await core.deletePersonalWord(learner.id, wordId);
  } catch (error) {
    return stateFor(error);
  }
  refresh();
  return { error: null };
}

/** What having AI draft a term gave: Word Drafts, or why not, and the tries left today. */
export type WordDraftResult =
  | { drafts: WordDraft[]; remaining: number; error?: never }
  | { error: string; remaining?: number; drafts?: never };

/**
 * Word Drafts of `term` written by AI for the Learner to pick from, taking
 * one of their tries of the day; nothing is saved.
 */
export async function draftWordsAction(term: string): Promise<WordDraftResult> {
  if (typeof term !== "string") throw new Error("Invalid term");
  const { learner } = await requireLearner();
  try {
    const { drafts, remaining } = await core.draftWords(learner.id, term);
    return { drafts, remaining };
  } catch (error) {
    if (error instanceof WordDraftTermError) {
      return { error: `Hãy nhập từ cần soạn, tối đa ${MAX_DRAFTED_TERM_LENGTH} ký tự.` };
    }
    if (error instanceof WordDraftLimitError) {
      const when = new Intl.DateTimeFormat("vi-VN", {
        timeZone: learner.timezone,
        hour: "2-digit",
        minute: "2-digit",
      }).format(error.resetsAt);
      return {
        error: `Bạn đã dùng hết ${WORD_DRAFTS_PER_DAY} lượt AI soạn từ hôm nay. Có lượt mới lúc ${when}; bạn vẫn tự điền được.`,
        remaining: 0,
      };
    }
    if (error instanceof AiNotConfiguredError) {
      return { error: "AI soạn từ chưa được bật. Bạn vẫn tự điền được." };
    }
    if (error instanceof WordDraftNoneError) {
      return {
        error:
          error.has.length > 0
            ? "Từ điển đã có từ này. Hãy tra lại trong từ điển, hoặc tự điền nếu bạn cần loại từ khác."
            : "Không tìm thấy từ này trong tiếng Anh. Hãy kiểm tra lại chính tả, hoặc tự điền nếu bạn chắc từ đúng.",
      };
    }
    if (!(error instanceof WordDraftFailedError)) console.error(error);
    return { error: "AI chưa soạn được từ này và lượt này không bị tính. Hãy thử lại hoặc tự điền." };
  }
}

/** How many more times the Learner may have AI draft Words today; null without AI. */
export async function wordDraftAllowanceAction(): Promise<number | null> {
  if (!core.canDraftWords) return null;
  const { learner } = await requireLearner();
  return (await core.wordDraftAllowance(learner.id)).remaining;
}
