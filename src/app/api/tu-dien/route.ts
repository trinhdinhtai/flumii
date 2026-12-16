import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/**
 * The Words the Dictionary has for `?tu=`, as WordSearch shows them while
 * the Learner types. A request, not a Server Action: those wait for each
 * other, and a look-up must be able to overtake an older one.
 */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  const words = await core.lookUpWords(learner.id, request.nextUrl.searchParams.get("tu") ?? "");
  return Response.json(words, { headers: { "Cache-Control": "no-store" } });
}
