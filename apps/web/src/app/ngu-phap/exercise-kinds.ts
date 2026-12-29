import type { GrammarExerciseInput } from "@flumii/core";

/** What each kind of Grammar Exercise is called on screen, as GLOSSARY.md names it. */
export const EXERCISE_KIND_LABELS: Record<GrammarExerciseInput["kind"], string> = {
  choice: "Trắc nghiệm",
  gap: "Điền từ",
  order: "Sắp xếp từ",
  correction: "Sửa lỗi",
  rewrite: "Viết lại câu",
  cloze: "Điền đoạn văn",
  judge: "Đúng hay sai",
  matching: "Ghép vế",
};
