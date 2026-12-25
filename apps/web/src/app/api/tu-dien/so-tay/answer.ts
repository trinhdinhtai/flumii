import { core } from "@/server/core";
import { listErrorMessage } from "@/app/tu-vung/word-list-errors";

/**
 * Does `save` and answers with what it gives and the Learner's lists as they
 * are then. When it could not be done, answers with the `error` to show, and
 * the lists all the same: one deleted elsewhere is no longer among them.
 */
export async function answerWithLists(learnerId: string, save: () => Promise<object | void>) {
  let status = 200;
  let result: object | void;
  try {
    result = await save();
  } catch (error) {
    status = 422;
    result = { error: listErrorMessage(error) };
  }
  return Response.json({ ...result, lists: await core.wordLists(learnerId) }, { status });
}
