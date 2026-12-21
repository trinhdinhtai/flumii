import { eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine, tidyTitle } from "./content-text";
import { LEVELS, type Level } from "./passage";

/** The slug of Học qua bài hát, the Dictation Collection of Song Lessons (ADR 0009). */
export const SONG_COLLECTION_SLUG = "hoc-qua-bai-hat";

/** Thrown when a Song Lesson's link is not a link to a YouTube video. */
export class InvalidYoutubeLinkError extends Error {
  constructor(link: string) {
    super(`"${link}" is not a link to a YouTube video`);
    this.name = "InvalidYoutubeLinkError";
  }
}

/**
 * Thrown when a Dictation Lesson that is not a Song Lesson would go in
 * Học qua bài hát, or a Song Lesson would leave it: the Collection holds
 * Song Lessons only, and AI does not draft them.
 */
export class SongCollectionError extends Error {
  constructor() {
    super(`Only Song Lessons go in the Dictation Collection "${SONG_COLLECTION_SLUG}"`);
    this.name = "SongCollectionError";
  }
}

/** Thrown when a Song Lesson has no singer. */
export class BlankArtistError extends Error {
  constructor() {
    super("A singer is needed");
    this.name = "BlankArtistError";
  }
}

/** Thrown when a Song Lesson's lyrics have no line that is not blank. */
export class BlankLyricsError extends Error {
  constructor() {
    super("Lyrics with at least one line are needed");
    this.name = "BlankLyricsError";
  }
}

/** What an Operator gives to start a Song Lesson. */
export type SongLessonInput = {
  /** A link to the song's video on YouTube, in any of its usual forms. */
  youtubeLink: string;
  title: string;
  artist: string;
  level: Level;
  /** The lyrics as pasted: each line that is not blank becomes a Dictation Line. */
  lyrics: string;
};

/** Song Lesson actions only an Operator may take. Reached through asOperator. */
export function songLessonEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * Creates a draft Song Lesson in Học qua bài hát, with one line for
     * each line of its lyrics that is not blank, in order. Returns its id.
     * Throws InvalidYoutubeLinkError when the link is not to a YouTube
     * video, BlankTitleError without a title, BlankArtistError without a
     * singer and BlankLyricsError without a line of lyrics.
     */
    async createSongLesson(input: SongLessonInput): Promise<string> {
      const videoId = youtubeVideoId(input.youtubeLink);
      if (!videoId) throw new InvalidYoutubeLinkError(input.youtubeLink);
      const title = tidyTitle(input.title);
      const artist = tidyLine(input.artist);
      if (!artist) throw new BlankArtistError();
      if (!LEVELS.includes(input.level)) throw new Error(`No level "${input.level}"`);
      const collectionId = await songCollectionId(db);
      const lines = input.lyrics.split(/\r?\n/).map(tidyLine).filter(Boolean);
      // Its lines come only from its lyrics: nothing could be added later.
      if (lines.length === 0) throw new BlankLyricsError();

      return db.transaction(async (tx) => {
        const [created] = await tx
          .insert(schema.dictationLesson)
          .values({
            collectionId,
            title,
            level: input.level,
            state: "draft",
            source: "operator",
            youtubeVideoId: videoId,
            artist,
            createdAt: clock.now(),
          })
          .returning({ id: schema.dictationLesson.id });
        await tx.insert(schema.dictationLine).values(
          lines.map((english, position) => ({
            lessonId: created.id,
            position,
            speaker: "",
            voice: null,
            english,
            vietnamese: "",
            acceptedSpellings: [],
          })),
        );
        return created.id;
      });
    },
  };
}

/** The id of Học qua bài hát. */
async function songCollectionId(db: Db): Promise<string> {
  const [collection] = await db
    .select({ id: schema.dictationCollection.id })
    .from(schema.dictationCollection)
    .where(eq(schema.dictationCollection.slug, SONG_COLLECTION_SLUG));
  if (!collection) throw new Error(`No Dictation Collection "${SONG_COLLECTION_SLUG}"`);
  return collection.id;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** Sites that show a video at /watch?v=ID, /embed/ID, /shorts/ID, /live/ID or /v/ID. */
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);
const VIDEO_PATH = /^\/(?:embed|shorts|live|v)\/([^/]+)\/?$/;

/**
 * The id of the YouTube video `link` points to, in any of the usual forms
 * of link: youtube.com/watch?v=ID, youtu.be/ID, an embed, a Short or a
 * live video, with or without https://. Null when it points to none.
 */
export function youtubeVideoId(link: string): string | null {
  const trimmed = link.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  let id: string | null | undefined;
  if (host === "youtu.be" || host === "www.youtu.be") {
    id = url.pathname.match(/^\/([^/]+)\/?$/)?.[1];
  } else if (YOUTUBE_HOSTS.has(host)) {
    id = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(VIDEO_PATH)?.[1];
  }
  return id && VIDEO_ID.test(id) ? id : null;
}
