import {
  DICTATION_VOICES,
  type Accent,
  type AcceptedSpelling,
  type DictationAudioFailure,
  type DictationLinePart,
  type DictationPublishBlocker,
  type DictationLessonState,
  type DictationLineProblem,
  type DictationVoice,
  type GrammarHighlightProblem,
} from "@flumii/core";
import { grammarPointLabel } from "../grammar-point-options";

export const LESSON_STATE_LABELS: Record<DictationLessonState, string> = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
};

export const VOICE_LABELS: Record<DictationVoice, string> = {
  female: "Giọng nữ",
  male: "Giọng nam",
};

export const VOICE_ITEMS = DICTATION_VOICES.map((voice) => ({
  value: voice,
  label: VOICE_LABELS[voice],
}));

export const ACCENT_LABELS: Record<Accent, string> = {
  uk: "giọng Anh",
  us: "giọng Mỹ",
};

/** An accent as a button beside a line names it. */
export const ACCENT_SHORT_LABELS: Record<Accent, string> = { uk: "Anh", us: "Mỹ" };

const LINE_PART_LABELS: Record<DictationLinePart, string> = {
  speaker: "người nói",
  english: "câu tiếng Anh",
  vietnamese: "bản dịch",
  audioUk: `audio ${ACCENT_LABELS.uk}`,
  audioUs: `audio ${ACCENT_LABELS.us}`,
  startMs: "mốc thời gian",
};

/**
 * Why a Dictation Lesson cannot be published yet, in words the Operator
 * reads. The lines of a Song Lesson are called "dòng", not "câu".
 */
export function publishBlockerMessage(blocker: DictationPublishBlocker, song = false): string {
  const line = song ? "Dòng" : "Câu";
  switch (blocker.kind) {
    case "no-lines":
      return song ? "Bài hát chưa có dòng lời nào." : "Bài chưa có câu nào.";
    case "incomplete-line":
      return `${line} ${blocker.position + 1} còn thiếu ${blocker.missing.map((part) => LINE_PART_LABELS[part]).join(", ")}.`;
    case "start-not-after-previous":
      return `${line} ${blocker.position + 1} có mốc không sau mốc của dòng trước. Mốc phải tăng dần.`;
  }
}

/** Which audio could not be made, in words the Operator reads. */
export function audioFailureMessage({ position, accent }: DictationAudioFailure): string {
  return `Câu ${position + 1}, ${ACCENT_LABELS[accent]}`;
}

/** Why a Dictation Line cannot be saved, in words the Operator reads. */
export function lineProblemMessage(problem: DictationLineProblem): string {
  switch (problem.kind) {
    case "phrase-not-in-line":
      return `“${problem.phrase}” không phải một cụm từ liền nhau trong câu tiếng Anh.`;
    case "blank-spelling":
      return `Cụm “${problem.phrase}” chưa có cách viết khác.`;
    case "blank-phrase":
      return `Cách viết “${problem.spelling}” chưa ghi cụm từ trong câu mà nó thay.`;
    case "blank-part":
      return `Bài đã đăng nên không được để trống ${LINE_PART_LABELS[problem.part]}.`;
  }
}

/** Why a line's Grammar Highlights cannot be saved, and which, in words the Operator reads. */
export function grammarProblemMessage(problem: GrammarHighlightProblem): string {
  if (problem.kind === "too-many-in-line") return `Mỗi câu có tối đa ${problem.most} mục ngữ pháp.`;
  const item = `Mục ${problem.index + 1}`;
  switch (problem.kind) {
    case "unknown-point":
      return problem.point
        ? `${item}: danh mục không có điểm “${problem.point}”.`
        : `${item}: chưa chọn điểm ngữ pháp.`;
    case "no-phrases":
      return `${item}: chưa nhập đoạn chữ nào của câu.`;
    case "phrase-not-in-line":
      return `${item}: “${problem.phrase}” không phải các từ trọn vẹn trong câu, hoặc không đúng thứ tự.`;
    case "blank-explanation":
      return `${item}: chưa có lời giải thích.`;
    case "too-many-in-lesson": {
      const lines = problem.positions.map((position) => position + 1).join(", ");
      return `${item}: mỗi điểm được giải thích tối đa ${problem.most} lần trong bài${lines && `, mà “${grammarPointLabel(problem.point)}” đã có ở câu ${lines}`}.`;
    }
  }
}

/** Why a changed line of a published Lesson was not saved: its new audio could not be made. */
export function lineAudioMessage(accents: Accent[]): string {
  const missing = accents.map((accent) => ACCENT_LABELS[accent]).join(" và ");
  return `Chưa tạo được audio ${missing} cho câu mới nên câu chưa đổi. Bấm “Lưu câu” để thử lại.`;
}

/**
 * Accepted Spellings as the Operator types them, one a line as
 * "cụm từ trong câu = cách viết khác". Returns the lines without "=" as
 * errors instead.
 */
export function parseAcceptedSpellings(
  text: string,
): { spellings: AcceptedSpelling[]; errors: string[] } {
  const spellings: AcceptedSpelling[] = [];
  const errors: string[] = [];
  text.split("\n").forEach((line, index) => {
    if (!line.trim()) return;
    const at = line.indexOf("=");
    if (at < 0) {
      errors.push(`Dòng ${index + 1} của cách viết khác cần dấu “=” giữa cụm từ trong câu và cách viết khác.`);
      return;
    }
    spellings.push({ phrase: line.slice(0, at).trim(), spelling: line.slice(at + 1).trim() });
  });
  return { spellings, errors };
}

export function formatAcceptedSpellings(spellings: AcceptedSpelling[]): string {
  return spellings.map(({ phrase, spelling }) => `${phrase} = ${spelling}`).join("\n");
}
