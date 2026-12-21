import { and, count, eq, isNotNull, isNull, sql, sum } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { mp3LengthMs } from "./mp3-length";

/** Keeps how long the MP3 `audio` at `url` plays. False, with nothing kept, when it is not an MP3. */
export async function saveAudioLength(db: Db, url: string, audio: Uint8Array): Promise<boolean> {
  const ms = mp3LengthMs(audio);
  if (ms === null) return false;
  await db
    .insert(schema.audioLength)
    .values({ url, ms })
    .onConflictDoUpdate({ target: schema.audioLength.url, set: { ms } });
  return true;
}

/**
 * How long the lines of each published lesson of a Dictation Collection play
 * in the Learner's accent, in milliseconds, by the lesson's id. A lesson with
 * a line of unknown length, as every Song Lesson, is left out.
 */
export async function readLessonLengths(db: Db, learnerId: string, collectionId: string): Promise<Map<string, number>> {
  const heard = sql`case when ${schema.learner.accent} = 'uk' then ${schema.dictationLine.audioUk} else ${schema.dictationLine.audioUs} end`;
  const lengths = await db
    .select({ lessonId: schema.dictationLine.lessonId, ms: sum(schema.audioLength.ms).mapWith(Number) })
    .from(schema.dictationLine)
    .innerJoin(schema.dictationLesson, eq(schema.dictationLesson.id, schema.dictationLine.lessonId))
    .innerJoin(schema.learner, eq(schema.learner.id, learnerId))
    .leftJoin(schema.audioLength, eq(schema.audioLength.url, heard))
    .where(and(eq(schema.dictationLesson.collectionId, collectionId), eq(schema.dictationLesson.state, "published")))
    .groupBy(schema.dictationLine.lessonId)
    .having(eq(count(), count(schema.audioLength.ms)));
  return new Map(lengths.map(({ lessonId, ms }) => [lessonId, ms]));
}

/** Learning how long audio made or uploaded before lengths were kept plays, as a script does. */
export function audioLengths({ db }: Pick<CoreDeps, "db">) {
  return {
    /**
     * Fetches with `load` every Dictation Line's audio of unknown length and
     * keeps its length. One that fails is logged and counted, and tried again
     * by the next run.
     */
    async measureDictationAudio(load: (url: string) => Promise<Uint8Array>): Promise<{ measured: number; failed: number }> {
      const urls = new Set<string>();
      for (const column of [schema.dictationLine.audioUk, schema.dictationLine.audioUs]) {
        const rows = await db
          .selectDistinct({ url: column })
          .from(schema.dictationLine)
          .leftJoin(schema.audioLength, eq(schema.audioLength.url, column))
          .where(and(isNotNull(column), isNull(schema.audioLength.url)));
        for (const { url } of rows) if (url) urls.add(url);
      }
      const run = { measured: 0, failed: 0 };
      const queue = [...urls];
      await Promise.all(
        Array.from({ length: 8 }, async () => {
          for (let url; (url = queue.shift()); ) {
            try {
              if (!(await saveAudioLength(db, url, await load(url)))) throw new Error("Not an MP3");
              run.measured++;
            } catch (error) {
              console.error(`No length for ${url}:`, error);
              run.failed++;
            }
          }
        }),
      );
      return run;
    },
  };
}
