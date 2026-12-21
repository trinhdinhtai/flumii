import {
  LENGTHS,
  LEVELS,
  type Length,
  type Level,
  type PassageState,
  type PublishBlocker,
  type Side,
} from "@flumii/core";

export const STATE_LABELS: Record<PassageState, string> = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
};

export const LENGTH_LABELS: Record<Length, string> = {
  short: "Ngắn",
  medium: "Vừa",
  long: "Dài",
};

export const SIDE_LABELS: Record<Side, string> = {
  english: "tiếng Anh",
  vietnamese: "tiếng Việt",
};

export const LEVEL_ITEMS = LEVELS.map((level) => ({ value: level, label: level }));
export const LENGTH_ITEMS = LENGTHS.map((length) => ({
  value: length,
  label: LENGTH_LABELS[length],
}));

export function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

export function isLength(value: unknown): value is Length {
  return LENGTHS.includes(value as Length);
}

export function isPassageState(value: unknown): value is PassageState {
  return typeof value === "string" && value in STATE_LABELS;
}

/** Why a Passage cannot be published yet, in words the Operator reads. */
export function blockerMessage(blocker: PublishBlocker): string {
  switch (blocker.kind) {
    case "not-draft":
      return "Bài đọc này không còn là bản nháp.";
    case "no-sentences":
      return "Bài đọc chưa có câu nào.";
    case "count-mismatch":
      return `Bản tiếng Anh có ${blocker.english} câu, bản tiếng Việt có ${blocker.vietnamese} câu. Hai bên cần có cùng số câu.`;
    case "empty-sentence":
      return `Câu ${blocker.position + 1} bên ${SIDE_LABELS[blocker.side]} đang trống.`;
  }
}

/** Whether `id` is shaped like a database id, so bad links fail softly. */
export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id,
  );
}
