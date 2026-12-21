import "server-only";
import { core } from "@/server/core";
import { SAVED_LIST_SLUG } from "@/app/tu-vung-labels";

/**
 * The Learner's Word List named by a path segment: "da-luu" for Đã lưu,
 * else the list's id. Null when the Learner has no such list.
 */
export async function wordListOf(learnerId: string, segment: string) {
  if (segment === SAVED_LIST_SLUG) {
    const [saved] = await core.wordLists(learnerId);
    return core.wordList(learnerId, saved.id);
  }
  return core.wordList(learnerId, segment);
}
