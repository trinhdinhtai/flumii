import { eq, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { courseEditing, courses } from "./course";
import { curatedDeckEditing } from "./curated-deck";
import { deckWordEditing } from "./deck-words";
import { dictationAudio } from "./dictation-audio";
import { dictationCollectionEditing } from "./dictation-collection";
import { dictationGeneration } from "./dictation-generation";
import { dictationLessonEditing } from "./dictation-lesson";
import { grammarLessonEditing } from "./grammar-lesson";
import { songLessonEditing } from "./song-lesson";
import { libraryWordEditing } from "./library-word";
import { passageEditing } from "./passage";
import { passageGeneration } from "./passage-generation";
import { topicEditing, topics } from "./topic";
import { writingPromptEditing } from "./writing-prompt";
import { writingPromptGeneration } from "./writing-prompt-generation";

/** Thrown when someone who is not an Operator asks for an Operator action. */
export class NotOperatorError extends Error {
  constructor() {
    super("Only an Operator can do this");
    this.name = "NotOperatorError";
  }
}

export function operators(deps: CoreDeps) {
  const { db } = deps;

  /**
   * Whether the account `userId` is an Operator, for showing the way to the
   * Operator pages. It grants nothing: actions still go through asOperator.
   */
  async function isOperator(userId: string) {
    const [account] = await db
      .select({ isOperator: schema.user.isOperator })
      .from(schema.user)
      .where(eq(schema.user.id, userId));
    return account?.isOperator ?? false;
  }

  return {
    isOperator,
    /**
     * The actions only an Operator may take, for the account `userId`.
     * Throws NotOperatorError for anyone else. Operator-only actions are
     * added here and never to the core itself, so they all go through this
     * check. (Listing Courses, Curated Decks and Topics is open to Learners too.)
     */
    async asOperator(userId: string) {
      if (!(await isOperator(userId))) throw new NotOperatorError();

      const { listTopics } = topics(deps);
      const { listCourses, getCourse } = courses(deps);
      return {
        /** The shared Topics, by name. */
        listTopics,
        /** Every Course, in the order they were created. */
        listCourses,
        /** The Course `slug`, or null when there is none. */
        getCourse,
        ...courseEditing(deps),
        ...curatedDeckEditing(deps),
        ...deckWordEditing(deps),
        ...libraryWordEditing(deps),
        ...topicEditing(deps),
        ...passageEditing(deps),
        ...passageGeneration(deps),
        ...dictationCollectionEditing(deps),
        ...dictationLessonEditing(deps),
        ...dictationAudio(deps),
        ...dictationGeneration(deps),
        ...songLessonEditing(deps),
        ...grammarLessonEditing(deps),
        ...writingPromptEditing(deps),
        ...writingPromptGeneration(deps),
      };
    },
  };
}

/**
 * Turns the Operator flag on or off for the account with `email`, whatever
 * its case. Returns false when there is no such account. Kept off the core
 * so the app cannot call it: only scripts/set-operator.ts does.
 */
export async function setOperator(
  db: Db,
  email: string,
  isOperator: boolean,
): Promise<boolean> {
  const updated = await db
    .update(schema.user)
    .set({ isOperator })
    .where(eq(sql`lower(${schema.user.email})`, email.toLowerCase()))
    .returning({ id: schema.user.id });
  return updated.length > 0;
}

export type Operator = Awaited<
  ReturnType<ReturnType<typeof operators>["asOperator"]>
>;
