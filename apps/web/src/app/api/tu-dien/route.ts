import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/**
 * What the Dictionary has for `?tu=`, as WordSearch shows it while the
 * Learner types: a page of Words, after the first `?bo-qua=` of them. A
 * request, not a Server Action: those wait for each other, and a look-up
 * must be able to overtake an older one.
 */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const query = request.nextUrl.searchParams;
  const offset = Number(query.get("bo-qua") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return new Response(null, { status: 400 });

  const learner = await core.ensureLearner(session.user.id);
  const found = await core.lookUpWords(learner.id, query.get("tu") ?? "", offset);
  return Response.json(found, { headers: { "Cache-Control": "no-store" } });
}
