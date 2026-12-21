import {
  DEFINITION_MAX_LENGTH,
  LibraryWordInputError,
  type LibraryWordInput,
} from "@flumii/core";

/** What each field of a Library Word is called on screen. */
export const WORD_FIELD_LABELS: Record<keyof LibraryWordInput, string> = {
  term: "Từ",
  partOfSpeech: "Loại từ",
  meaning: "Nghĩa",
  ipaUk: "Phiên âm Anh – Anh",
  ipaUs: "Phiên âm Anh – Mỹ",
  example: "Câu ví dụ",
  exampleTranslation: "Dịch câu ví dụ",
  definition: "Định nghĩa tiếng Anh",
  definitionTranslation: "Định nghĩa tiếng Việt",
};

const FIELDS = Object.keys(WORD_FIELD_LABELS) as (keyof LibraryWordInput)[];

/**
 * The Library Word a form of TermFields and ContentFields submitted, with
 * blanks for missing fields.
 */
export function wordFrom(formData: FormData): Required<LibraryWordInput> {
  return Object.fromEntries(
    FIELDS.map((field) => {
      const value = formData.get(field);
      return [field, typeof value === "string" ? value : ""];
    }),
  ) as Required<LibraryWordInput>;
}

/** Why a Library Word some Learner has a Card for can't be deleted. */
export const HAS_CARDS =
  "Người học đã có thẻ ôn tập cho từ này nên không xoá được.";

/** A LibraryWordInputError as the Operator reads it. */
export function wordInputMessage(error: LibraryWordInputError): string {
  const names = (fields: (keyof LibraryWordInput)[]) =>
    fields
      .map((f) => WORD_FIELD_LABELS[f])
      .map((label) => label[0].toLowerCase() + label.slice(1))
      .join(", ");
  const blank = names(error.fields);
  const tooLong = names(error.tooLong);
  return [
    blank && `Hãy điền ${blank}.`,
    tooLong && `Hãy rút gọn ${tooLong}, tối đa ${DEFINITION_MAX_LENGTH} ký tự.`,
  ]
    .filter(Boolean)
    .join(" ");
}
