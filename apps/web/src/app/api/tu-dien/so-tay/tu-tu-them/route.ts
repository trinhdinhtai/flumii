import { personalWordFrom } from "@flumii/core";
import { personalWordRefusal } from "@/app/tu-vung/personal-word-form";
import { core } from "@/server/core";
import { makeAudioSoon } from "@/server/word-audio-soon";
import { writeRoute } from "@/server/write-route";
import { answerWithLists } from "../answer";

/**
 * Writes the Personal Word `word` into the list `listId`. When the library or
 * the Learner has it already, that Word is the `existing` of the answer, to
 * save instead.
 */
export const POST = writeRoute(async ({ id: learnerId }, { listId, word }) => {
  if (typeof listId !== "string" || !word || typeof word !== "object") {
    return new Response(null, { status: 400 });
  }
  const fields = word as Record<string, unknown>;
  return answerWithLists(
    learnerId,
    async () => {
      const wordId = await core.addPersonalWord(learnerId, listId, personalWordFrom((name) => fields[name]));
      await makeAudioSoon(wordId);
    },
    personalWordRefusal,
  );
});
