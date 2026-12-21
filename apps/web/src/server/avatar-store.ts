import "server-only";
import { AwsClient } from "aws4fetch";
import type { AvatarStore } from "@flumii/core";
import { r2ConfigFromEnv, type R2Config } from "./word-audio";

/** One call should never take longer than this. */
const TIMEOUT_MS = 20_000;

/** An AvatarStore on the public R2 bucket that keeps audio too (ADR 0012). */
export function createR2AvatarStore(config: R2Config): AvatarStore {
  const r2 = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const prefix = `${config.publicUrl}/`;
  return {
    async put(key, image, contentType) {
      const response = await r2.fetch(`${endpoint}/${key}`, {
        method: "PUT",
        headers: {
          "content-type": contentType,
          // Each upload gets a new key, so a file never changes.
          "cache-control": "public, max-age=31536000, immutable",
        },
        body: new Uint8Array(image),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`R2 ${response.status}: ${await response.text()}`);
      return prefix + key;
    },
    keyOf: (url) => (url.startsWith(prefix) ? url.slice(prefix.length) : null),
    async remove(key) {
      const response = await r2.fetch(`${endpoint}/${key}`, {
        method: "DELETE",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok && response.status !== 404) {
        throw new Error(`R2 ${response.status}: ${await response.text()}`);
      }
    },
  };
}

/** The AvatarStore set up from the environment, or undefined without R2. */
export function avatarStoreFromEnv(env = process.env): AvatarStore | undefined {
  const r2 = r2ConfigFromEnv(env);
  return r2 && createR2AvatarStore(r2);
}
