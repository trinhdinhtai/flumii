import type { Accent, PressedWordPart } from "@flumii/core";

/** What Flumii tells the Extension of the account (`/api/tien-ich/tai-khoan`). */
export type Account = { accent: Accent; canDraftWords: boolean };

/** Why Flumii gave no answer. */
type NoAnswer =
  | { status: "signed-out" }
  /** Flumii did not answer, so nobody knows. */
  | { status: "unreachable" };

/** Whether the Learner is signed in to Flumii in this browser. */
export type SignIn = { status: "signed-in"; account: Account } | NoAnswer;

/** What the Dictionary has for a word or phrase, and the accent the Learner reads it in. */
export type LookUp = { status: "found"; parts: PressedWordPart[]; accent: Accent } | NoAnswer;

/** What Flumii answers at `path`. */
async function get<T>(path: string): Promise<{ status: "ok"; body: T } | NoAnswer> {
  try {
    const response = await fetch(`${__FLUMII_ORIGIN__}${path}`, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return { status: "signed-out" };
    if (!response.ok) return { status: "unreachable" };
    return { status: "ok", body: (await response.json()) as T };
  } catch {
    return { status: "unreachable" };
  }
}

/** Asks Flumii who is signed in. Only for the service worker (ADR 0017). */
export async function fetchSignIn(): Promise<SignIn> {
  const account = await get<Account>("/api/tien-ich/tai-khoan");
  return account.status === "ok" ? { status: "signed-in", account: account.body } : account;
}

/** Looks `text` up in the Dictionary. Only for the service worker (ADR 0017). */
export async function fetchLookUp(text: string): Promise<LookUp> {
  const [parts, signIn] = await Promise.all([
    get<PressedWordPart[]>(`/api/tu-dien/tu-trong-cau?${new URLSearchParams({ tu: text })}`),
    fetchSignIn(),
  ]);
  if (parts.status !== "ok") return parts;
  if (signIn.status !== "signed-in") return signIn;
  return { status: "found", parts: parts.body, accent: signIn.account.accent };
}

/** Opens Flumii's sign-in page in a new tab. */
export function openSignIn() {
  void browser.tabs.create({ url: `${__FLUMII_ORIGIN__}/dang-nhap` });
}
