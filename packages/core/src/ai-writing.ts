/** What every core module that writes content with AI shares. */

/** Thrown when AI is asked to write Passages or Dictation Lessons but none is set up. */
export class AiNotConfiguredError extends Error {
  constructor() {
    super("No AI is set up");
    this.name = "AiNotConfiguredError";
  }
}

/**
 * Runs `call` and keeps its result if `check` accepts it. A call that throws
 * or is turned down is run once more. Returns null when both fail.
 */
export async function tryTwice<T, R>(
  call: () => Promise<T>,
  check: (result: T) => R | null,
): Promise<R | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const checked = check(await call());
      if (checked !== null) return checked;
    } catch {
      // Tried again below, or counted as missing.
    }
  }
  return null;
}
