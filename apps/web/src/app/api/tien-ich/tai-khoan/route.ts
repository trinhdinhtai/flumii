import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/**
 * What the Extension needs to know of the account: the accent to read Words
 * in, and whether AI can draft them. 401 tells it nobody is signed in.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  return Response.json(
    { accent: learner.accent, canDraftWords: core.canDraftWords },
    { headers: { "Cache-Control": "no-store" } },
  );
}
