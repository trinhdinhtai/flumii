import "server-only";
import { after } from "next/server";
import { core } from "./core";

/** How long saving a Personal Word waits for its audio before answering, in ms. */
const AUDIO_WAIT_MS = 3000;

/**
 * Makes the Word's missing audio, waiting up to AUDIO_WAIT_MS so the page
 * the Learner sees next usually has it. Audio that takes longer is finished
 * once the Learner has the answer; the Word works without it.
 */
export async function makeAudioSoon(wordId: string) {
  const audio = core.generateWordAudio([wordId]);
  after(() => audio);
  await Promise.race([
    audio.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, AUDIO_WAIT_MS)),
  ]);
}
