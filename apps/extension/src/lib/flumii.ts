import type { Accent, LibraryWord, PersonalWordInput, PressedWordPart, WordListSummary } from "@flumii/core";

/** What Flumii tells the Extension of the account (`/api/tien-ich/tai-khoan`). */
export type Account = { accent: Accent; canDraftWords: boolean };

/** Why Flumii gave no answer. */
type NoAnswer =
  | { status: "signed-out" }
  /** Flumii did not answer, so nobody knows. */
  | { status: "unreachable" };

/** Whether the Learner is signed in to Flumii in this browser. */
export type SignIn = { status: "signed-in"; account: Account } | NoAnswer;

/** What the Dictionary has for a word or phrase, the accent the Learner reads it in, and their Word Lists. */
export type LookUp =
  | { status: "found"; parts: PressedWordPart[]; accent: Accent; lists: WordListSummary[] }
  | NoAnswer;

/** Why a Word was not saved, with the Learner's Word Lists as they are then when Flumii said so. */
type NotSaved =
  /** `error` tells the Learner why not. */
  { status: "refused"; error: string; lists: WordListSummary[] } | NoAnswer;

/** What came of saving a Word, or of taking it out of a list, with the Learner's Word Lists as they are then. */
export type Saving = { status: "saved"; lists: WordListSummary[] } | NotSaved;

/** The same for a new list: the one the Word went to, Đã lưu when there was no room for another (`fellBack`). */
export type SavingToNewList =
  | { status: "saved"; lists: WordListSummary[]; listId: string; fellBack: boolean }
  | NotSaved;

/** A Word the Learner could save instead of writing the same one again. */
export type ExistingWord = Pick<LibraryWord, "id" | "term" | "partOfSpeech" | "meaning">;

/** What came of adding a Personal Word; `existing` when the library or the Learner has it already. */
export type Adding =
  | { status: "saved"; lists: WordListSummary[] }
  | { status: "refused"; error: string; existing?: ExistingWord; lists: WordListSummary[] }
  | NoAnswer;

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

/** The write sent last: a list ticked and unticked at once must end as it was left. */
let lastWrite: Promise<unknown> = Promise.resolve();

/** Sends `body` to `path`, once the writes before it are done. */
function write<T>(path: string, body: object) {
  const answer = lastWrite.then(() => post<T>(path, body));
  lastWrite = answer;
  return answer;
}

async function post<T>(path: string, body: object): Promise<({ status: "saved" } & T) | NotSaved> {
  try {
    const response = await fetch(`${__FLUMII_ORIGIN__}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "include",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return { status: "signed-out" };
    if (response.status === 422) return { status: "refused", ...(await response.json()) };
    if (!response.ok) return { status: "unreachable" };
    return { status: "saved", ...((await response.json()) as T) };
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
  const [parts, signIn, lists] = await Promise.all([
    get<PressedWordPart[]>(`/api/tu-dien/tu-trong-cau?${new URLSearchParams({ tu: text })}`),
    fetchSignIn(),
    get<WordListSummary[]>("/api/tu-dien/so-tay"),
  ]);
  if (parts.status !== "ok") return parts;
  if (signIn.status !== "signed-in") return signIn;
  if (lists.status !== "ok") return lists;
  return { status: "found", parts: parts.body, accent: signIn.account.accent, lists: lists.body };
}

/** Saves a Word to a list, or takes it out with `saved` false. Only for the service worker (ADR 0017). */
export function saveWord(wordId: string, listId: string, saved: boolean): Promise<Saving> {
  return write<{ lists: WordListSummary[] }>("/api/tu-dien/so-tay/tu", { wordId, listId, saved });
}

/** Makes a list named `name` and saves a Word to it. Only for the service worker (ADR 0017). */
export function saveWordToNewList(wordId: string, name: string): Promise<SavingToNewList> {
  return write<{ lists: WordListSummary[]; listId: string; fellBack: boolean }>("/api/tu-dien/so-tay", {
    wordId,
    name,
  });
}

/** Writes a Personal Word into a list. Only for the service worker (ADR 0017). */
export function addWord(listId: string, word: PersonalWordInput): Promise<Adding> {
  return write<{ lists: WordListSummary[] }>("/api/tu-dien/so-tay/tu-tu-them", { listId, word });
}

/** Opens Flumii's sign-in page in a new tab. */
export function openSignIn() {
  void browser.tabs.create({ url: `${__FLUMII_ORIGIN__}/dang-nhap` });
}
