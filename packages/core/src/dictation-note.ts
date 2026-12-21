import { and, eq, inArray } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { LINE_NOTE_MAX_LENGTH } from "./dictation-note-limit";

export { LINE_NOTE_MAX_LENGTH };

/** Thrown when a Line Note is longer than LINE_NOTE_MAX_LENGTH. */
export class LineNoteTooLongError extends Error {
  constructor() {
    super(`A Line Note is at most ${LINE_NOTE_MAX_LENGTH} characters`);
    this.name = "LineNoteTooLongError";
  }
}

/** A Dictation Line of a Lesson, by its place in it. */
export type DictationLineRef = { lessonId: string; position: number };

/** The Line Notes Learners write on Dictation Lines. */
export function dictationNotes({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * Keeps `text`, trimmed, as the Learner's Line Note on a line of a
     * published Lesson, in place of the one before; blank, the line has no
     * note. False, with nothing saved, when the Lesson is not published.
     * Throws LineNoteTooLongError past LINE_NOTE_MAX_LENGTH.
     */
    async saveDictationLineNote(learnerId: string, { lessonId, position }: DictationLineRef, text: string) {
      const note = text.trim();
      if (note.length > LINE_NOTE_MAX_LENGTH) throw new LineNoteTooLongError();
      const [line] = await db
        .select({ id: schema.dictationLine.id })
        .from(schema.dictationLine)
        .innerJoin(schema.dictationLesson, eq(schema.dictationLesson.id, schema.dictationLine.lessonId))
        .where(
          and(
            eq(schema.dictationLine.lessonId, lessonId),
            eq(schema.dictationLine.position, position),
            eq(schema.dictationLesson.state, "published"),
          ),
        );
      if (!line) return false;
      const key = and(eq(schema.dictationLineNote.learnerId, learnerId), eq(schema.dictationLineNote.lineId, line.id));
      if (!note) {
        await db.delete(schema.dictationLineNote).where(key);
        return true;
      }
      const updatedAt = clock.now();
      await db
        .insert(schema.dictationLineNote)
        .values({ learnerId, lineId: line.id, text: note, updatedAt })
        .onConflictDoUpdate({
          target: [schema.dictationLineNote.learnerId, schema.dictationLineNote.lineId],
          set: { text: note, updatedAt },
        });
      return true;
    },
  };
}

/** The Learner's Line Notes on the lines `lineIds`, by line id. */
export async function readLineNotes(db: Db, learnerId: string, lineIds: string[]): Promise<Map<string, string>> {
  if (lineIds.length === 0) return new Map();
  const notes = await db
    .select({ lineId: schema.dictationLineNote.lineId, text: schema.dictationLineNote.text })
    .from(schema.dictationLineNote)
    .where(and(eq(schema.dictationLineNote.learnerId, learnerId), inArray(schema.dictationLineNote.lineId, lineIds)));
  return new Map(notes.map(({ lineId, text }) => [lineId, text]));
}
