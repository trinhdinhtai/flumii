// No database here, so client components may import it.

/** What a Learner without a name is called to others. */
export const NAMELESS_LEARNER = "Người học Flumii";

/**
 * What other Learners see a Learner called: their name, trimmed, or
 * NAMELESS_LEARNER when it is blank. Never their email.
 */
export function learnerDisplayName(name: string) {
  return name.trim() || NAMELESS_LEARNER;
}

/** The longest name a Learner may give themselves, in characters. */
export const MAX_LEARNER_NAME = 50;

/** Thrown when a Learner gives themselves a blank name or one too long. */
export class LearnerNameError extends Error {
  constructor() {
    super(`A Learner's name must not be blank or longer than ${MAX_LEARNER_NAME} characters`);
    this.name = "LearnerNameError";
  }
}
