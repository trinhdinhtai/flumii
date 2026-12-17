import type { WritingStatus } from "@/core";

export { WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "@/app/quan-ly/de-viet/labels";

/** Luyện viết, the list of Writing Prompts. */
export const WRITING_PATH = "/hoc/luyen-viet";

export const WRITING_STATUS_LABELS: Record<WritingStatus, string> = {
  "not-started": "Chưa viết",
  writing: "Đang viết",
};

/** The page to write to the Writing Prompt `id`. */
export function writingPromptPath(id: string) {
  return `${WRITING_PATH}/${id}`;
}
