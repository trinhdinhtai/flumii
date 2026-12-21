import "server-only";
import { ThinkingLevel, type GoogleGenAI } from "@google/genai";
import type { Written } from "@flumii/core";
import { GEMINI_MODEL, geminiCost } from "./gemini";

/** One call should never take longer than this. */
const TIMEOUT_MS = 60_000;

/**
 * Asks Gemini for JSON matching `schema` and reads the result out of it.
 * An answer that is not that shape still cost money, so it comes back as
 * `fallback` with its cost: the core turns it down and tries again.
 */
export async function askGeminiJson<T>(
  ai: GoogleGenAI,
  {
    system,
    prompt,
    schema,
    read,
    fallback,
  }: {
    system: string;
    prompt: string;
    schema: object;
    read: (json: unknown) => T | null;
    fallback: T;
  },
): Promise<Written<T>> {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      httpOptions: { timeout: TIMEOUT_MS },
    },
  });
  let json: unknown = null;
  try {
    json = JSON.parse(response.text ?? "");
  } catch {
    // Read as nothing below.
  }
  return {
    result: read(json) ?? fallback,
    costUsd: geminiCost(response.usageMetadata ?? {}),
  };
}
