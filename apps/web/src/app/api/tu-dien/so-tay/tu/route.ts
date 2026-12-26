import { core } from "@/server/core";
import { writeRoute } from "@/server/write-route";
import { answerWithLists } from "../answer";

/** Saves the Word `wordId` to the list `listId`, or takes it out with `saved` false. */
export const POST = writeRoute(async ({ id: learnerId }, { wordId, listId, saved }) => {
  if (typeof wordId !== "string" || typeof listId !== "string" || typeof saved !== "boolean") {
    return new Response(null, { status: 400 });
  }
  return answerWithLists(learnerId, () =>
    saved
      ? core.saveWord(learnerId, wordId, listId)
      : core.removeWordFromList(learnerId, listId, wordId),
  );
});
