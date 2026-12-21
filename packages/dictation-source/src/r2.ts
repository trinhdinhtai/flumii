import { AwsClient } from "aws4fetch";

/** Where to put audio: the R2 bucket and the keys that may write to it. */
export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string };

const NAMES = {
  accountId: "R2_ACCOUNT_ID",
  accessKeyId: "R2_ACCESS_KEY_ID",
  secretAccessKey: "R2_SECRET_ACCESS_KEY",
  bucket: "R2_BUCKET",
} as const satisfies Record<keyof R2Config, string>;

/** The R2 settings in `env`; throws naming, never showing, those missing. */
export function r2ConfigFrom(env: Record<string, string | undefined>): R2Config {
  const missing = Object.values(NAMES).filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Missing ${missing.join(", ")}: give them in .env or with --env <file>`);
  return Object.fromEntries(Object.entries(NAMES).map(([key, name]) => [key, env[name]!.trim()])) as R2Config;
}

/**
 * Puts each file's bytes at its key in the bucket, a few at a time, trying
 * each up to four times; the audio never changes once put, so it may be
 * cached for good. Returns the keys that still failed.
 */
export async function uploadAudio(
  config: R2Config,
  files: { key: string; read: () => Promise<Uint8Array> }[],
): Promise<string[]> {
  const r2 = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const queue = [...files];
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        const body = await file.read();
        let ok = false;
        for (let attempt = 0; attempt < 4 && !ok; attempt++) {
          const response = await r2
            .fetch(`${endpoint}/${file.key}`, {
              method: "PUT",
              headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=31536000, immutable" },
              body,
            })
            .catch(() => null);
          ok = response?.ok ?? false;
        }
        if (!ok) failed.push(file.key);
      }
    }),
  );
  return failed;
}
