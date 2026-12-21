import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NotOperatorError } from "@flumii/core";
import { auth } from "./auth";
import { core } from "./core";

/** The current session. Sends visitors without a valid one to sign in. */
async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/dang-nhap");
  return session;
}

/**
 * The signed-in user and their Learner. Sends visitors without a valid
 * session to the sign-in page.
 */
export async function requireLearner() {
  const session = await requireSession();

  const learner = await core.ensureLearner(session.user.id);
  return { user: session.user, learner };
}

/**
 * The signed-in account's Operator actions. Sends visitors to the sign-in page
 * and Learners who are not Operators back to /hoc.
 */
export async function requireOperator() {
  const session = await requireSession();

  try {
    return await core.asOperator(session.user.id);
  } catch (error) {
    if (error instanceof NotOperatorError) redirect("/");
    throw error;
  }
}
