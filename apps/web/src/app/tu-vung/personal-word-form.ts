import {
  PERSONAL_WORD_ERRORS,
  PersonalWordInputError,
  PersonalWordNotFoundError,
  WordExistsError,
  WordListNotFoundError,
  type PersonalWordInput,
} from "@flumii/core";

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

/** What to tell the Learner when a Personal Word could not be written. */
export function personalWordRefusal(error: unknown): { error: string; existing?: ExistingWord } {
  if (error instanceof PersonalWordInputError) {
    return { error: error.fields.map((field) => PERSONAL_WORD_ERRORS[field]).join(" ") };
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
