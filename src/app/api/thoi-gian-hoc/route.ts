import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/**
 * Takes the seconds of Study Time a study screen has counted (ADR 0011).
 * The core decides how much of a report to believe.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const seconds =
    body && typeof body === "object" && "seconds" in body ? Number(body.seconds) : Number.NaN;
  if (!Number.isFinite(seconds)) return new Response(null, { status: 400 });

  const learner = await core.ensureLearner(session.user.id);
  await core.recordStudyTime(learner.id, seconds);
  return new Response(null, { status: 204 });
}
