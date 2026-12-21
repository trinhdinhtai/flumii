import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";

/** The largest avatar a Learner may upload, in bytes (ADR 0012). */
export const MAX_AVATAR_BYTES = 200_000;

export type AvatarType = "image/webp" | "image/jpeg" | "image/png";

/** Keeps uploaded avatars where every browser can fetch them (ADR 0012). */
export type AvatarStore = {
  /** Stores `image` as `key` and gives its public URL. */
  put(key: string, image: Uint8Array, contentType: AvatarType): Promise<string>;
  /** The key of a URL `put` gave, or null for any other URL, such as Google's. */
  keyOf(url: string): string | null;
  /** Deletes the file at `key`, if there is one. */
  remove(key: string): Promise<void>;
};

/** Thrown when an avatar is empty, too large, or not a WebP, JPEG or PNG image. */
export class AvatarError extends Error {
  constructor(reason: string) {
    super(`Not an avatar Flumii takes: ${reason}`);
    this.name = "AvatarError";
  }
}

/** Thrown when there is nowhere to keep avatars: R2 is not set up. */
export class AvatarStoreMissingError extends Error {
  constructor() {
    super("No AvatarStore is set up");
    this.name = "AvatarStoreMissingError";
  }
}

const ascii = (bytes: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...bytes.subarray(from, to));

/** What image `bytes` hold, told by their first bytes; null when none Flumii takes. */
export function sniffAvatarType(bytes: Uint8Array): AvatarType | null {
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") {
    return "image/png";
  }
  return null;
}

const EXTENSIONS: Record<AvatarType, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export function avatars({ db, clock, avatarStore }: CoreDeps) {
  /** The Learner's user row's id and picture. */
  async function userOf(learnerId: string) {
    const [row] = await db
      .select({ userId: schema.user.id, image: schema.user.image })
      .from(schema.learner)
      .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
      .where(eq(schema.learner.id, learnerId));
    if (!row) throw new Error(`No Learner ${learnerId}`);
    return row;
  }

  /**
   * Sets the Learner's picture to `image`, then deletes the avatar they
   * uploaded before, if any. A delete that fails only leaves a file behind.
   */
  async function replaceImage(learnerId: string, image: string | null) {
    const user = await userOf(learnerId);
    await db
      .update(schema.user)
      .set({ image, updatedAt: clock.now() })
      .where(eq(schema.user.id, user.userId));
    const oldKey = user.image && avatarStore?.keyOf(user.image);
    if (oldKey?.startsWith(`avatars/${learnerId}/`)) {
      await avatarStore!.remove(oldKey).catch(() => {});
    }
  }

  return {
    /** Whether Learners can upload an avatar here: R2 is set up. */
    canUploadAvatar(): boolean {
      return avatarStore !== undefined;
    },

    /**
     * Makes `image` the Learner's avatar, in place of any they had, Google's
     * included. Throws AvatarError unless it is a WebP, JPEG or PNG image,
     * told by its bytes, of at most MAX_AVATAR_BYTES; AvatarStoreMissingError
     * when R2 is not set up.
     */
    async setAvatar(learnerId: string, image: Uint8Array): Promise<void> {
      if (!avatarStore) throw new AvatarStoreMissingError();
      if (image.length === 0) throw new AvatarError("empty");
      if (image.length > MAX_AVATAR_BYTES) throw new AvatarError("too large");
      const contentType = sniffAvatarType(image);
      if (!contentType) throw new AvatarError("not a WebP, JPEG or PNG image");
      // A new key each time, so the file never changes and caches keep it for good.
      const key = `avatars/${learnerId}/${randomUUID()}.${EXTENSIONS[contentType]}`;
      const url = await avatarStore.put(key, image, contentType);
      await replaceImage(learnerId, url);
    },

    /** Takes the Learner's avatar away, uploaded or Google's: they show their initial again. */
    async removeAvatar(learnerId: string): Promise<void> {
      await replaceImage(learnerId, null);
    },
  };
}
