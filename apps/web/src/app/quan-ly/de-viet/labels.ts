export { isWritingLevel, isWritingTopic, isWritingType } from "@flumii/core";

import {
  WRITING_LEVELS,
  WRITING_TOPICS,
  WRITING_TYPES,
  type WritingPromptProblem,
  type WritingPromptState,
  type WritingTopicKey,
  type WritingTypeKey,
} from "@flumii/core";

export const WRITING_STATE_LABELS: Record<WritingPromptState, string> = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
};

export const WRITING_TYPE_NAMES = Object.fromEntries(
  WRITING_TYPES.map((type) => [type.key, type.name]),
) as Record<WritingTypeKey, string>;

export const WRITING_TOPIC_NAMES = Object.fromEntries(
  WRITING_TOPICS.map((topic) => [topic.key, topic.name]),
) as Record<WritingTopicKey, string>;

export const WRITING_LEVEL_ITEMS = WRITING_LEVELS.map((level) => ({ value: level, label: level }));
export const WRITING_TYPE_ITEMS = WRITING_TYPES.map((type) => ({ value: type.key, label: type.name }));
export const WRITING_TOPIC_ITEMS = WRITING_TOPICS.map((topic) => ({ value: topic.key, label: topic.name }));
export const WRITING_STATE_ITEMS = Object.entries(WRITING_STATE_LABELS).map(([value, label]) => ({ value, label }));

export function isWritingPromptState(value: unknown): value is WritingPromptState {
  return typeof value === "string" && value in WRITING_STATE_LABELS;
}

/** What is wrong with a Writing Prompt, in words the Operator reads. */
export function writingPromptProblemMessage(problem: WritingPromptProblem): string {
  switch (problem) {
    case "blank-english":
      return "Hãy nhập đề bằng tiếng Anh.";
    case "blank-vietnamese":
      return "Hãy nhập bản dịch tiếng Việt của đề.";
    case "word-range":
      return "Số từ gợi ý chưa hợp lệ: hai mức phải là số nguyên, mức thấp lớn hơn 0 và không lớn hơn mức cao.";
  }
}
