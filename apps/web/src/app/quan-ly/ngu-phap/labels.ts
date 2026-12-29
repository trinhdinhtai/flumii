import {
  CLOZE_GAPS_MIN,
  FIRST_RUN_KINDS,
  GRAMMAR_LEVELS,
  MATCHING_PAIRS_MIN,
  ORDER_PIECES_MIN,
  RUN_EXERCISES,
  type GrammarAudioFailure,
  type GrammarExamplePart,
  type GrammarExercisePointError,
  type GrammarExerciseProblem,
  type GrammarExerciseText,
  type GrammarLevel,
  type GrammarPublishBlocker,
} from "@flumii/core";
import { EXERCISE_KIND_LABELS } from "@/app/ngu-phap/exercise-kinds";
import { grammarPointLabel } from "../grammar-point-options";
import { ACCENT_LABELS } from "../luyen-nghe/labels";

export const GRAMMAR_LEVEL_ITEMS = GRAMMAR_LEVELS.map((level) => ({ value: level, label: level }));

export function isGrammarLevel(value: unknown): value is GrammarLevel {
  return GRAMMAR_LEVELS.includes(value as GrammarLevel);
}

const EXAMPLE_PART_LABELS: Record<GrammarExamplePart, string> = {
  english: "câu tiếng Anh",
  vietnamese: "bản dịch",
  audioUk: `audio ${ACCENT_LABELS.uk}`,
  audioUs: `audio ${ACCENT_LABELS.us}`,
};

const EXERCISE_TEXT_LABELS: Record<GrammarExerciseText, string> = {
  prompt: "đề",
  instruction: "yêu cầu",
  options: "lựa chọn",
  explanation: "lời giải thích",
};

/** Why a Grammar Lesson cannot be published yet, in words the Operator reads. */
export function grammarBlockerMessage(blocker: GrammarPublishBlocker): string {
  switch (blocker.kind) {
    case "no-explanation":
      return "Bài chưa có phần giải thích.";
    case "no-examples":
      return "Bài chưa có câu ví dụ nào.";
    case "incomplete-example":
      return `Câu ví dụ ${blocker.position + 1} còn thiếu ${blocker.missing.map((part) => EXAMPLE_PART_LABELS[part]).join(", ")}.`;
    case "incomplete-exercise":
      return `Câu bài tập ${blocker.position + 1} còn thiếu ${blocker.missing.map((text) => EXERCISE_TEXT_LABELS[text]).join(", ")}.`;
    case "few-exercises": {
      const kinds = FIRST_RUN_KINDS.map((kind) => EXERCISE_KIND_LABELS[kind]).join(", ");
      return `Cần ít nhất ${RUN_EXERCISES} câu bài tập độ khó 1 hoặc 2 thuộc các dạng ${kinds} cho lượt đầu của người học, hiện có ${blocker.fit}.`;
    }
  }
}

/** A Grammar Example's audio that could not be made, as the Operator reads it. */
export function grammarAudioFailureMessage({ position, accent }: GrammarAudioFailure): string {
  return `Câu ví dụ ${position + 1}, ${ACCENT_LABELS[accent]}`;
}

const EXERCISE_PROBLEM_LABELS: Record<GrammarExerciseProblem, string> = {
  "option-count": "phải có đúng 4 lựa chọn",
  answer: "chưa chọn đáp án đúng",
  "same-options": "có hai lựa chọn giống nhau, nên không chỉ một đáp án đúng",
  "gap-count": "phải có đúng một chỗ trống, viết bằng ___",
  "no-answers": "chưa có đáp án, hoặc có chỗ trống chưa có đáp án",
  "prompt-accepted": "có câu đúng được chấm giống hệt câu trong đề, vì khi chấm không tính chữ hoa, dấu phẩy, dấu cuối câu và dạng viết tắt",
  "piece-count": `phải có ít nhất ${ORDER_PIECES_MIN} mảnh từ`,
  end: "chỉ được có dấu câu ở ô dấu câu cuối câu, như . hoặc ?",
  "no-orders": "chưa có thứ tự đúng nào",
  "order-pieces": "có thứ tự đúng không dùng đúng đủ các mảnh từ, mỗi mảnh một lần",
  "few-gaps": `phải có ít nhất ${CLOZE_GAPS_MIN} chỗ trống trong đoạn văn, mỗi chỗ viết bằng ___`,
  "gap-answers": "có số chỗ trống trong đoạn văn không khớp số danh sách đáp án",
  "no-corrections": "là câu sai nhưng chưa có cách sửa nào",
  "few-pairs": `phải có ít nhất ${MATCHING_PAIRS_MIN} cặp vế`,
  "half-pair": "có cặp còn thiếu một vế",
  "same-lefts": "có hai vế trái được chấm giống nhau, nên không chỉ một cách ghép đúng",
  "same-rights": "có hai vế phải được chấm giống nhau, nên không chỉ một cách ghép đúng",
  difficulty: "phải có độ khó 1, 2 hoặc 3",
};

/** Why a Grammar Exercise could not be saved, as the Operator reads it. */
export function grammarExerciseProblemMessage({
  position,
  problem,
}: {
  position: number;
  problem: GrammarExerciseProblem;
}): string {
  return `Câu bài tập ${position + 1} ${EXERCISE_PROBLEM_LABELS[problem]}.`;
}

/** Why a Grammar Point cannot be taken off a lesson, as the Operator reads it. */
export function untaughtPointMessage({ point, positions }: GrammarExercisePointError["untaught"][number]): string {
  const which = positions.map((position) => position + 1).join(", ");
  return `Câu bài tập ${which} đang dùng điểm "${grammarPointLabel(point)}" mà bài không dạy. Hãy chọn điểm khác cho các câu đó, hoặc thêm lại điểm này vào bài.`;
}
