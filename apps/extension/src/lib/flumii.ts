/** What Flumii tells the Extension of the account (`/api/tien-ich/tai-khoan`). */
export type Account = { accent: "uk" | "us"; canDraftWords: boolean };

/** Whether the Learner is signed in to Flumii in this browser. */
export type SignIn =
  | { status: "signed-in"; account: Account }
  | { status: "signed-out" }
  /** Flumii did not answer, so nobody knows. */
  | { status: "unreachable" };

/** Asks Flumii who is signed in. Only for the service worker (ADR 0017). */
export async function fetchSignIn(): Promise<SignIn> {
  try {
    const response = await fetch(`${__FLUMII_ORIGIN__}/api/tien-ich/tai-khoan`, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return { status: "signed-out" };
    if (!response.ok) return { status: "unreachable" };
    return { status: "signed-in", account: (await response.json()) as Account };
  } catch {
    return { status: "unreachable" };
  }
}
