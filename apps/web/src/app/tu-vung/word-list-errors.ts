import {
  MAX_WORD_LIST_NAME,
  MAX_WORD_LISTS,
  SavedListError,
  WordListLimitError,
  WordListNameError,
  WordListNotFoundError,
  WordNotFoundError,
} from "@flumii/core";

/** What to tell the Learner when a list could not be made or changed. */
export function listErrorMessage(error: unknown): string {
  if (error instanceof WordListNameError) {
    return `Tên danh sách cần có chữ và dài tối đa ${MAX_WORD_LIST_NAME} ký tự.`;
  }
  if (error instanceof WordListLimitError) {
    return `Bạn đã có đủ ${MAX_WORD_LISTS} danh sách. Hãy xoá bớt một danh sách để tạo thêm.`;
  }
  if (error instanceof WordListNotFoundError) {
    return "Không tìm thấy danh sách này.";
  }
  if (error instanceof WordNotFoundError) {
    return "Không tìm thấy từ này.";
  }
  if (error instanceof SavedListError) {
    return "Không thể đổi tên hay xoá danh sách “Đã lưu”.";
  }
  throw error;
}
