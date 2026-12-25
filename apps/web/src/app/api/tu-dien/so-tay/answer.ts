import { core } from "@/server/core";
import { listErrorMessage } from "@/app/tu-vung/word-list-errors";

/** What to answer when a save was refused: the `error` to show, and more that helps. */
type Refusal = (error: unknown) => { error: string };

/**
 * Does `save` and answers with what it gives and the Learner's lists as they
 * are then. When it could not be done, answers with what `refusal` makes of
 * the error, and the lists all the same: one deleted elsewhere is no longer
 * among them.
 */
export async function answerWithLists(
  learnerId: string,
  save: () => Promise<object | void>,
  refusal: Refusal = (error) => ({ error: listErrorMessage(error) }),
) {
  let status = 200;
  let result: object | void;
  try {
    result = await save();
  } catch (error) {
    status = 422;
    result = refusal(error);
  }
  return Response.json({ ...result, lists: await core.wordLists(learnerId) }, { status });
}
