import { asc } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { isUniqueViolation } from "./db-errors";

export type Topic = { id: string; name: string };

/** Thrown when a Topic's name is already used by another Topic. */
export class DuplicateTopicError extends Error {
  constructor(name: string) {
    super(`A Topic named "${name}" already exists`);
    this.name = "DuplicateTopicError";
  }
}

/** Thrown when a Topic's name is empty or only spaces. */
export class BlankTopicNameError extends Error {
  constructor() {
    super("A Topic needs a name");
    this.name = "BlankTopicNameError";
  }
}


export function topics({ db }: CoreDeps) {
  return {
    /** The shared Topics, by name. */
    async listTopics(): Promise<Topic[]> {
      return db
        .select({ id: schema.topic.id, name: schema.topic.name })
        .from(schema.topic)
        .orderBy(asc(schema.topic.name));
    },
  };
}

/** Topic actions only an Operator may take. Reached through asOperator. */
export function topicEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * Adds a Topic to the shared list, its name in NFC form, trimmed and
     * with runs of spaces collapsed. Throws BlankTopicNameError when nothing is left, and
     * DuplicateTopicError when another Topic has the name, whatever its case.
     */
    async createTopic(rawName: string): Promise<Topic> {
      const name = rawName.normalize("NFC").trim().replace(/\s+/g, " ");
      if (!name) throw new BlankTopicNameError();
      try {
        const [created] = await db
          .insert(schema.topic)
          .values({ name, createdAt: clock.now() })
          .returning({ id: schema.topic.id, name: schema.topic.name });
        return created;
      } catch (error) {
        if (isUniqueViolation(error)) throw new DuplicateTopicError(name);
        throw error;
      }
    },
  };
}
