import "server-only";
import { headers } from "next/headers";
import { extensionIds, mayWriteFrom } from "@/lib/write-origin";
import { auth } from "./auth";
import { core } from "./core";

/** The Learner a request is from. */
type RequestLearner = Awaited<ReturnType<typeof core.ensureLearner>>;

/**
 * A Route Handler that changes something for the signed-in Learner, for the
 * Extension, which cannot call Server Actions. It goes by the sign-in cookie,
 * so it refuses a request made by any other site or extension (ADR 0017), and
 * sends no CORS header. `handle` gets the fields of the JSON sent, unchecked.
 */
export function writeRoute(
  handle: (learner: RequestLearner, sent: Record<string, unknown>) => Promise<Response>,
) {
  return async (request: Request): Promise<Response> => {
    const allowed = {
      flumiiUrl: process.env.BETTER_AUTH_URL,
      ids: extensionIds(process.env.EXTENSION_IDS),
    };
    if (!mayWriteFrom(request.headers.get("Origin"), allowed)) return new Response(null, { status: 403 });

    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return new Response(null, { status: 401 });

    const sent: unknown = await request.json().catch(() => null);
    if (!sent || typeof sent !== "object") return new Response(null, { status: 400 });

    const learner = await core.ensureLearner(session.user.id);
    return handle(learner, sent as Record<string, unknown>);
  };
}
