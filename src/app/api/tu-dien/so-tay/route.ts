import { headers } from "next/headers";
import type { Accent, WordListSummary } from "@/core";
import { auth } from "@/server/auth";
import { core } from "@/server/core";

/** What the Dictionary needs of the Learner to say a Word and to save it. */
export type Notebook = { accent: Accent; lists: WordListSummary[] };

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const learner = await core.ensureLearner(session.user.id);
  const notebook: Notebook = { accent: learner.accent, lists: await core.wordLists(learner.id) };
  return Response.json(notebook, { headers: { "Cache-Control": "no-store" } });
}
