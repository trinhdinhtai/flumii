import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { core } from "@/server/core";
import { writeRoute } from "@/server/write-route";
import { answerWithLists } from "./answer";

/** The Learner's Word Lists, for the Dictionary to save a Word to. */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  return Response.json(await core.wordLists(learner.id), {
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Makes a list named `name` and saves the Word `wordId` to it, or to Đã lưu
 * once all lists are taken (`fellBack`).
 */
export const POST = writeRoute(async ({ id: learnerId }, { wordId, name }) => {
  if (typeof wordId !== "string" || typeof name !== "string") return new Response(null, { status: 400 });
  return answerWithLists(learnerId, () => core.saveWordToNewList(learnerId, wordId, name));
});
