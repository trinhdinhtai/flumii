import { isWritingType, type WritingStatus, type WritingTypeKey } from "@/core";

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

/** The practice mode Luyện viết opens on: the lightest, quickest to start. */
export const DEFAULT_WRITING_TYPE = "dich-cau" satisfies WritingTypeKey;

/** The Writing Type the `dang-bai` search param picks, the default one when it picks none. */
export function writingTypeFromParam(value: string | null | undefined): WritingTypeKey {
  return isWritingType(value) ? value : DEFAULT_WRITING_TYPE;
}
