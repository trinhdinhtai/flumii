import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/**
 * What the Dictionary has for `?tu=`, a word pressed in a line of English.
 * A request, not a Server Action: those wait for each other, and the word
 * pressed last must not wait for the ones before.
 */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  const parts = await core.lookUpPressedWord(learner.id, request.nextUrl.searchParams.get("tu") ?? "");
  return Response.json(parts, { headers: { "Cache-Control": "no-store" } });
}
