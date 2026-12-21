/**
 * What a shared link says about Flumii: the root title and description, and
 * the words on the Open Graph image, kept in one place so they never drift.
 * They say how Flumii teaches, not what it has, so new features never date them.
 */
export const SLOGAN = "Tiếng Anh chậm mà chắc";

/** Two lines, broken after the comma: the image sets them one under the other. */
export const DESCRIPTION_LINES = [
  "Flumii là ứng dụng học tiếng Anh theo từng bài ngắn,",
  "để bạn học đều mỗi ngày và nhớ lâu.",
] as const;

export const DESCRIPTION = DESCRIPTION_LINES.join(" ");
