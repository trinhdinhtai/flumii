/**
 * The real audio adapters (ADR 0006, ADR 0008): Google Cloud Text-to-Speech
 * says a Word's term or a Dictation Line and Cloudflare R2 keeps the MP3. Used by the app and by scripts,
 * so it does not import "server-only"; only server code may import it.
 */
import { AwsClient } from "aws4fetch";
import type {
  Accent,
  AudioStore,
  DictationVoice,
  SpeechSynthesizer,
  WordAudio,
} from "@flumii/core";

/**
 * The Google voice for each accent and voice. Words use the female ones,
 * as they always have.
 */
const VOICES: Record<Accent, Record<DictationVoice, { languageCode: string; name: string }>> = {
  uk: {
    female: { languageCode: "en-GB", name: "en-GB-Neural2-C" },
    male: { languageCode: "en-GB", name: "en-GB-Neural2-B" },
  },
  us: {
    female: { languageCode: "en-US", name: "en-US-Neural2-F" },
    male: { languageCode: "en-US", name: "en-US-Neural2-D" },
  },
};

/** One call should never take longer than this. */
const TIMEOUT_MS = 20_000;

/** A SpeechSynthesizer backed by the Google Cloud Text-to-Speech REST API. */
export function createGoogleSpeechSynthesizer(apiKey: string): SpeechSynthesizer {
  return {
    async speak(text, accent, voice = "female") {
      const response = await fetch(
        "https://texttospeech.googleapis.com/v1/text:synthesize",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            input: { text },
            voice: VOICES[accent][voice],
            audioConfig: { audioEncoding: "MP3" },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        throw new Error(`Google TTS ${response.status}: ${await response.text()}`);
      }
      const { audioContent } = (await response.json()) as { audioContent?: string };
      if (!audioContent) throw new Error("Google TTS sent no audio");
      return Uint8Array.from(Buffer.from(audioContent, "base64"));
    },
  };
}

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Where the bucket is public, e.g. https://pub-….r2.dev, without a trailing slash. */
  publicUrl: string;
};

/** An AudioStore backed by a public Cloudflare R2 bucket, through its S3 API. */
export function createR2AudioStore(config: R2Config): AudioStore {
  const r2 = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  return {
    async put(key, audio) {
      const response = await r2.fetch(`${endpoint}/${key}`, {
        method: "PUT",
        headers: {
          "content-type": "audio/mpeg",
          // A key is made from what is said, so its audio never changes.
          "cache-control": "public, max-age=31536000, immutable",
        },
        body: audio,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`R2 ${response.status}: ${await response.text()}`);
      }
      return `${config.publicUrl}/${key}`;
    },
    async find(key) {
      const url = `${config.publicUrl}/${key}`;
      const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.ok) return url;
      if (response.status === 404) return null;
      throw new Error(`R2 ${response.status} for ${url}`);
    },
  };
}

/**
 * The audio adapters set up from the environment, or undefined when any
 * variable is missing: then Words just have no audio, and Dictation audio
 * cannot be made.
 */
export function wordAudioFromEnv(env = process.env): WordAudio | undefined {
  const apiKey = env.GOOGLE_TTS_API_KEY;
  const r2 = r2ConfigFromEnv(env);
  if (!apiKey || !r2) return undefined;
  return {
    synthesizer: createGoogleSpeechSynthesizer(apiKey),
    store: createR2AudioStore(r2),
  };
}

/** The R2 bucket set up in the environment, or undefined when any variable is missing. */
export function r2ConfigFromEnv(env = process.env): R2Config | undefined {
  const r2 = {
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
    publicUrl: env.R2_PUBLIC_URL?.replace(/\/+$/, ""),
  };
  if (Object.values(r2).some((value) => !value)) return undefined;
  return r2 as R2Config;
}
