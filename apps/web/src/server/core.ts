import "server-only";
import { createCore } from "@flumii/core";
import { avatarStoreFromEnv } from "./avatar-store";
import { db } from "./db";
import { createGeminiDictationWriter } from "./gemini-dictation-writer";
import { createGeminiPassageWriter } from "./gemini-passage-writer";
import { createGeminiWordWriter } from "./gemini-word-writer";
import { createGeminiWritingPromptWriter } from "./gemini-writing-prompt-writer";
import { wordAudioFromEnv } from "./word-audio";

const geminiApiKey = process.env.GEMINI_API_KEY;

export const core = createCore({
  db,
  clock: { now: () => new Date() },
  // Without a key the AI features say they are not set up; nothing else
  // changes.
  passageWriter: geminiApiKey
    ? createGeminiPassageWriter(geminiApiKey)
    : undefined,
  dictationWriter: geminiApiKey
    ? createGeminiDictationWriter(geminiApiKey)
    : undefined,
  writingPromptWriter: geminiApiKey
    ? createGeminiWritingPromptWriter(geminiApiKey)
    : undefined,
  wordWriter: geminiApiKey ? createGeminiWordWriter(geminiApiKey) : undefined,
  // Without Google TTS and R2 set up, Words have no audio.
  wordAudio: wordAudioFromEnv(),
  // Without R2 set up, Learners cannot upload an avatar.
  avatarStore: avatarStoreFromEnv(),
});
