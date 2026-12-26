import { draftWordsFor } from "@/app/tu-vung/word-drafts";
import { writeRoute } from "@/server/write-route";

/** How long AI may take, in milliseconds: less than the Extension waits (flumii.ts), which would lose the drafts, and a try with them. */
const LIMIT_MS = 25_000;

/**
 * Word Drafts of `term` written by AI, for the Learner to pick from; nothing
 * is saved. It takes one of their tries of the day, so it is a write, open
 * only to Flumii and the Extension.
 */
export const POST = writeRoute(async (learner, { term }) => {
  if (typeof term !== "string") return new Response(null, { status: 400 });
  const result = await draftWordsFor(learner, term, LIMIT_MS);
  return Response.json(result, { status: result.drafts ? 200 : 422 });
});
