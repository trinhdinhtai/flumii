import {
  isWritingLevel,
  isWritingType,
  type WritingLevel,
  type WritingStatus,
  type WritingTopicKey,
  type WritingTypeKey,
} from "@/core";

export { WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "@/app/quan-ly/de-viet/labels";

/** Luyện viết, the list of Writing Prompts. */
export const WRITING_PATH = "/hoc/luyen-viet";

export const WRITING_STATUS_LABELS: Record<WritingStatus, string> = {
  "not-started": "Chưa viết",
  writing: "Đang viết",
};

/** What each mode asks of the Learner, in a line under the list's heading. */
export const WRITING_TYPE_DESCRIPTIONS: Record<WritingTypeKey, string> = {
  "dich-cau": "Dịch lần lượt từng câu tiếng Việt sang tiếng Anh, theo chủ đề.",
  "dich-doan": "Dịch một đoạn văn tiếng Việt sang tiếng Anh.",
  "toeic-writing": "Viết email và đoạn văn ngắn như phần thi viết TOEIC.",
  "ielts-writing": "Viết bài luận như phần thi viết IELTS.",
};

/** The page to write to the Writing Prompt `id`. */
export function writingPromptPath(id: string) {
  return `${WRITING_PATH}/${id}`;
}

/** The URL slug, in place of a topic, of a run of random Dịch câu sentences. */
export const RANDOM_SENTENCES = "ngau-nhien";

/** How many sentences a random run has. */
export const RANDOM_SENTENCE_COUNT = 10;

/**
 * The page to translate the Dịch câu sentences of `topic`, at `level` or
 * all, opening on the sentence `id` when given.
 */
export function sentencePath(topic: WritingTopicKey | typeof RANDOM_SENTENCES, id?: string, level?: string) {
  const query = new URLSearchParams();
  if (level) query.set("trinh-do", level);
  if (id) query.set("cau", id);
  const search = query.toString();
  return `${WRITING_PATH}/dich-cau/${topic}${search ? `?${search}` : ""}`;
}

/** The practice mode Luyện viết opens on: the lightest, quickest to start. */
export const DEFAULT_WRITING_TYPE = "dich-cau" satisfies WritingTypeKey;

/**
 * The cookies that keep the Learner's last choice of mode and level on
 * Luyện viết, so the list opens on it; named after the search params.
 */
export const WRITING_FILTER_COOKIES = { "dang-bai": "luyen-viet-dang-bai", "trinh-do": "luyen-viet-trinh-do" };

/** The level the list shows when the Learner has never picked one: the easiest. */
export const DEFAULT_WRITING_LEVEL = "A1" satisfies WritingLevel;

/** The level the `trinh-do` search param picks, the default one when it picks none. */
export function writingLevelFromParam(value: string | null | undefined): WritingLevel {
  return isWritingLevel(value) ? value : DEFAULT_WRITING_LEVEL;
}

/** The Writing Type the `dang-bai` search param picks, the default one when it picks none. */
export function writingTypeFromParam(value: string | null | undefined): WritingTypeKey {
  return isWritingType(value) ? value : DEFAULT_WRITING_TYPE;
}
