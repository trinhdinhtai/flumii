/**
 * The Gemini model and prices the app's AI uses. Used by the app and by
 * scripts, so it does not import "server-only".
 */

export const GEMINI_MODEL = "gemini-3.8-flash";

/**
 * Gemini 3.8 Flash's standard price in USD per million tokens; thinking
 * tokens are billed as output. The lower launch price ends on 2026-12-31,
 * so estimates use this one.
 */
export const GEMINI_PRICE = { input: 1.5, output: 7.5 };

/** How much less the Batch API charges, as a fraction of the price. */
export const GEMINI_BATCH_DISCOUNT = 0.5;

/** What one Gemini call cost in USD, from its usage metadata. */
export function geminiCost(usage: {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
}): number {
  const output =
    (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0);
  return (
    ((usage.promptTokenCount ?? 0) * GEMINI_PRICE.input +
      output * GEMINI_PRICE.output) /
    1e6
  );
}
