import "server-only";
import {
  AiNotConfiguredError,
  MAX_DRAFTED_TERM_LENGTH,
  WordDraftFailedError,
  WordDraftLimitError,
  WordDraftNoneError,
  WordDraftTermError,
  WORD_DRAFTS_PER_DAY,
  type WordDraft,
} from "@flumii/core";
import { core } from "@/server/core";

/** What having AI draft a term gave: Word Drafts, or why not, and the tries left today. */
export type WordDraftResult =
  | { drafts: WordDraft[]; remaining: number; error?: never }
  | { error: string; remaining?: number; drafts?: never };

/**
 * Has AI draft `term` for `learner`, within `limitMs` milliseconds when given,
 * and puts why it could not in words, for the app and the Extension alike.
 */
export async function draftWordsFor(
  learner: { id: string; timezone: string },
  term: string,
  limitMs?: number,
): Promise<WordDraftResult> {
  try {
    const { drafts, remaining } = await core.draftWords(learner.id, term, limitMs);
    return { drafts, remaining };
  } catch (error) {
    if (error instanceof WordDraftTermError) {
      return { error: `Hãy nhập từ cần soạn, tối đa ${MAX_DRAFTED_TERM_LENGTH} ký tự.` };
    }
    if (error instanceof WordDraftLimitError) {
      const when = new Intl.DateTimeFormat("vi-VN", {
        timeZone: learner.timezone,
        hour: "2-digit",
        minute: "2-digit",
      }).format(error.resetsAt);
      return {
        error: `Bạn đã dùng hết ${WORD_DRAFTS_PER_DAY} lượt AI soạn từ hôm nay. Có lượt mới lúc ${when}; bạn vẫn tự điền được.`,
        remaining: 0,
      };
    }
    if (error instanceof AiNotConfiguredError) {
      return { error: "AI soạn từ chưa được bật. Bạn vẫn tự điền được." };
    }
    if (error instanceof WordDraftNoneError) {
      return {
        error:
          error.has.length > 0
            ? "Từ điển đã có từ này. Hãy tra lại trong từ điển, hoặc tự điền nếu bạn cần loại từ khác."
            : "Không tìm thấy từ này trong tiếng Anh. Hãy kiểm tra lại chính tả, hoặc tự điền nếu bạn chắc từ đúng.",
      };
    }
    if (!(error instanceof WordDraftFailedError)) console.error(error);
    return { error: "AI chưa soạn được từ này và lượt này không bị tính. Hãy thử lại hoặc tự điền." };
  }
}
