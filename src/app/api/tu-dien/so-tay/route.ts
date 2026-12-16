import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/** The Learner's Word Lists, for the Dictionary to save a Word to. */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  return Response.json(await core.wordLists(learner.id), {
    headers: { "Cache-Control": "no-store" },
  });
}
