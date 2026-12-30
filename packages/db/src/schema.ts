import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Better Auth core tables (user, session, account, verification).

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  /**
   * Whether this account is an Operator. Not a Better Auth field, so no
   * auth endpoint can set it; only the database or scripts/set-operator.ts.
   */
  isOperator: boolean("is_operator").default(false).notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Flumii domain tables.

export const learner = pgTable("learner", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull(),
  /** The accent of the IPA and audio the Learner gets on a Word. */
  accent: text("accent", { enum: ["uk", "us"] }).default("uk").notNull(),
  /** The Learner's latest Rating while it can still be undone. */
  undoableReviewLogId: uuid("undoable_review_log_id").references(
    (): AnyPgColumn => reviewLog.id,
    { onDelete: "set null" },
  ),
  /** The direction the Learner last practised translating in, if any. */
  translationDirection: text("translation_direction", {
    enum: ["en-vi", "vi-en"],
  }),
  /** The level the Learner last practised translating at, if any. */
  translationLevel: text("translation_level", {
    enum: ["A1", "A2", "B1", "B2", "C1", "C2"],
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

/**
 * A Topic: the field of work a Curated Deck or Passage belongs to. The list
 * is shared and managed by Operators; names are unique whatever their case.
 */
export const topic = pgTable(
  "topic",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("topic_name_unique").on(sql`lower(${t.name})`)],
);

/**
 * A Course: Curated Decks with one purpose, such as TOEIC. Its Decks' levels
 * are labels on the Course's level scale; `seq` orders Courses as created.
 */
export const course = pgTable("course", {
  id: uuid("id").primaryKey().defaultRandom(),
  seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  levelScale: text("level_scale", { enum: ["cefr", "ielts", "toeic"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

/**
 * A Curated Deck: the Words of one Vocabulary Topic at one level of exactly
 * one Course, which has no other Deck of that level and Topic (ADR 0005).
 * Its slug is stable so imports can find it again; Learners only see it
 * once it is published.
 */
export const deck = pgTable(
  "deck",
  {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind", { enum: ["curated"] }).notNull(),
  slug: text("slug").unique(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => course.id),
  /** A label on the level scale of the Deck's Course. */
  level: text("level").notNull(),
  state: text("state", { enum: ["draft", "published", "hidden"] }).notNull(),
  /** The key of the Deck's Vocabulary Topic on VOCABULARY_TOPICS (ADR 0004). */
  topicKey: text("topic_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("deck_course_id_level_topic_key_unique").on(
      t.courseId,
      t.level,
      t.topicKey,
    ),
  ],
);

/**
 * A Word: one meaning of an English term. A Library Word (no `learnerId`)
 * is shared by every Curated Deck that lists it (ADR 0003); the Word
 * Library holds one Word per term, whatever its case, and part of speech.
 * A Personal Word belongs to the Learner `learnerId`, who holds at most one
 * per term and part of speech. Terms are kept with single spaces.
 */
export const word = pgTable(
  "word",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The Learner a Personal Word belongs to; null for a Library Word. */
    learnerId: uuid("learner_id").references((): AnyPgColumn => learner.id, {
      onDelete: "cascade",
    }),
    term: text("term").notNull(),
    partOfSpeech: text("part_of_speech").notNull(),
    meaning: text("meaning").notNull(),
    /** IPA in a British accent. */
    ipaUk: text("ipa_uk").notNull(),
    /** IPA in an American accent. */
    ipaUs: text("ipa_us").notNull(),
    /**
     * Public URL of the term spoken in a British accent, or null until it
     * is made (ADR 0006).
     */
    audioUk: text("audio_uk"),
    /** Public URL of the term spoken in an American accent, or null. */
    audioUs: text("audio_us"),
    example: text("example").notNull(),
    exampleTranslation: text("example_translation").notNull(),
    /** The Definition in English; empty when the Word has none. */
    definition: text("definition").notNull().default(""),
    /** The Definition in Vietnamese; empty when the Word has none. */
    definitionTranslation: text("definition_translation").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("word_term_part_of_speech_unique")
      .on(sql`lower(${t.term})`, t.partOfSpeech)
      .where(sql`${t.learnerId} is null`),
    uniqueIndex("personal_word_unique")
      .on(t.learnerId, sql`lower(${t.term})`, t.partOfSpeech)
      .where(sql`${t.learnerId} is not null`),
  ],
);

/** A Library Word listed by a Curated Deck, at its place in the Deck. */
export const deckWord = pgTable(
  "deck_word",
  {
    deckId: uuid("deck_id")
      .notNull()
      .references(() => deck.id, { onDelete: "cascade" }),
    wordId: uuid("word_id")
      .notNull()
      .references(() => word.id),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.deckId, t.wordId] }),
    index("deck_word_word_id_idx").on(t.wordId),
  ],
);

/**
 * A Learner's Card for a Word, with its FSRS state (ADR 0001). Created by a
 * Learn Session; `seq` orders Cards by when they were created.
 */
export const card = pgTable(
  "card",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    wordId: uuid("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    scheduleStatus: text("schedule_status", {
      enum: ["new", "learning", "review"],
    }).notNull(),
    /** FSRS State: 0 New, 1 Learning, 2 Review, 3 Relearning. */
    state: integer("state").$type<0 | 1 | 2 | 3>().notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    lastReviewAt: timestamp("last_review_at", { withTimezone: true }),
    stability: doublePrecision("stability").notNull(),
    stabilityFast: doublePrecision("stability_fast").notNull(),
    difficulty: doublePrecision("difficulty").notNull(),
    reps: integer("reps").notNull(),
    lapses: integer("lapses").notNull(),
    scheduledDays: doublePrecision("scheduled_days").notNull(),
    learningStep: integer("learning_step").notNull(),
    /**
     * How the Word became the Card in a Learn Session: through a lesson
     * (Học), or marked Biết rồi. Only lessons count toward the New Word Limit.
     */
    origin: text("origin", { enum: ["lesson", "known"] })
      .default("lesson")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    unique("card_learner_id_word_id_unique").on(t.learnerId, t.wordId),
    index("card_learner_id_due_at_idx").on(t.learnerId, t.dueAt),
  ],
);

/**
 * A Word a Learner put off (Để sau) in a Learn Session, and when: their
 * Learn Sessions offer it after every unsorted Word, earliest first.
 */
export const skippedWord = pgTable(
  "skipped_word",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    wordId: uuid("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.wordId] })],
);

/**
 * A Word List: a Learner's own list of Words. Every Learner has exactly one
 * `saved` list, "Đã lưu", which cannot be renamed or deleted, and up to
 * MAX_WORD_LISTS `custom` ones; `seq` orders them as created.
 */
export const wordList = pgTable(
  "word_list",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["saved", "custom"] }).notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("word_list_learner_id_idx").on(t.learnerId),
    uniqueIndex("word_list_saved_unique")
      .on(t.learnerId)
      .where(sql`${t.kind} = 'saved'`),
  ],
);

/**
 * A Word in a Word List. It only refers to the Word: taking it out leaves
 * the Learner's Card alone. `seq` orders the Words as saved.
 */
export const wordListWord = pgTable(
  "word_list_word",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => wordList.id, { onDelete: "cascade" }),
    wordId: uuid("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.wordId] }),
    index("word_list_word_word_id_idx").on(t.wordId),
  ],
);

/** One rating of a Card, with its FSRS state before and after. */
export const reviewLog = pgTable(
  "review_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => card.id, { onDelete: "cascade" }),
    rating: text("rating", { enum: ["again", "hard", "good", "easy"] }).notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull(),
    before: jsonb("before").notNull(),
    after: jsonb("after").notNull(),
  },
  (t) => [index("review_log_card_id_idx").on(t.cardId)],
);

/**
 * A Studied Day of a Learner: a date in their timezone on which they rated
 * enough Cards, or rated at least one and had no Card left due. It keeps the
 * Rating that made it one, so undoing that Rating takes the day back.
 */
export const studiedDay = pgTable(
  "studied_day",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    reviewLogId: uuid("review_log_id")
      .notNull()
      .references(() => reviewLog.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.day] })],
);

/**
 * A Learner's Study Time on a date in their timezone: the seconds they spent
 * active on a study screen (ADR 0011). `lastRecordedAt` caps each report by
 * the real time gone since the one before.
 */
export const studyTime = pgTable(
  "study_time",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    seconds: integer("seconds").notNull(),
    lastRecordedAt: timestamp("last_recorded_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.learnerId, t.day] }),
    // Friend Suggestions look for Learners with Study Time lately.
    index("study_time_last_recorded_at_idx").on(t.lastRecordedAt),
  ],
);

/**
 * The ledger of XP (lá): one row each time a Learner earns some, with what
 * earned it. XP is kept, not worked out again from history, because deleting
 * a Card or hiding a lesson must not lower anyone's total (ADR 0010): what
 * earned it may go, leaving its reference empty, but the row stays.
 */
export const xpEntry = pgTable(
  "xp_entry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    /** What kind of learning earned it; `conversion` is XP from before XP existed. */
    kind: text("kind", {
      enum: ["review", "lesson", "dictation", "translation", "grammar", "conversion"],
    }).notNull(),
    /** The Daily Review Rating that earned it; undoing the Rating takes the row away. */
    reviewLogId: uuid("review_log_id").references(() => reviewLog.id, {
      onDelete: "set null",
    }),
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("xp_entry_learner_id_earned_at_idx").on(t.learnerId, t.earnedAt),
    index("xp_entry_review_log_id_idx").on(t.reviewLogId),
  ],
);

/**
 * A Passage: an English text with its Vietnamese translation, as Sentence
 * pairs. Learners only ever see published Passages.
 */
export const passage = pgTable(
  "passage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    level: text("level", {
      enum: ["A1", "A2", "B1", "B2", "C1", "C2"],
    }).notNull(),
    length: text("length", { enum: ["short", "medium", "long"] }).notNull(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topic.id),
    state: text("state", { enum: ["draft", "published", "hidden"] }).notNull(),
    source: text("source", { enum: ["ai", "operator"] }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [index("passage_state_idx").on(t.state)],
);

/**
 * A Sentence: the English and Vietnamese pieces at one position of a
 * Passage. While the Passage is a draft, either side may be missing (the
 * sides have different counts) and rows are rewritten freely; once it is
 * published, (Passage, position) is the Sentence's fixed identity.
 */
export const sentence = pgTable(
  "sentence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    passageId: uuid("passage_id")
      .notNull()
      .references(() => passage.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    english: text("english"),
    vietnamese: text("vietnamese"),
  },
  (t) => [
    unique("sentence_passage_id_position_unique").on(t.passageId, t.position),
  ],
);

/** A translation of a Sentence accepted for one direction of practice. */
export const acceptedTranslation = pgTable(
  "accepted_translation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sentenceId: uuid("sentence_id")
      .notNull()
      .references(() => sentence.id, { onDelete: "cascade" }),
    direction: text("direction", { enum: ["en-vi", "vi-en"] }).notNull(),
    text: text("text").notNull(),
    source: text("source", { enum: ["passage", "learner"] }).notNull(),
    state: text("state", {
      enum: ["accepted", "pending", "hidden"],
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("accepted_translation_sentence_id_idx").on(t.sentenceId)],
);

/**
 * One go of a Learner at translating a Passage in one direction: the
 * session their tries count in. Redoing the Passage starts a new run; the
 * latest run is the Learner's progress.
 */
export const passageRun = pgTable(
  "passage_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    passageId: uuid("passage_id")
      .notNull()
      .references(() => passage.id, { onDelete: "cascade" }),
    direction: text("direction", { enum: ["en-vi", "vi-en"] }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("passage_run_learner_id_passage_id_idx").on(
      t.learnerId,
      t.passageId,
      t.direction,
    ),
  ],
);

/**
 * One translation a Learner submitted for a Sentence, with how it was
 * graded: `match` when it matched an Accepted Translation, `self` when the
 * Learner compares it with the answers themselves.
 */
export const translationAttempt = pgTable(
  "translation_attempt",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    sentenceId: uuid("sentence_id")
      .notNull()
      .references(() => sentence.id, { onDelete: "cascade" }),
    direction: text("direction", { enum: ["en-vi", "vi-en"] }).notNull(),
    /** The Passage run it was tried in. */
    runId: uuid("run_id").references(() => passageRun.id, {
      onDelete: "cascade",
    }),
    text: text("text").notNull(),
    /** Đúng, Gần đúng or Sai; none when the Learner compares themselves. */
    grade: text("grade", { enum: ["correct", "close", "wrong"] }),
    method: text("method", { enum: ["match", "ai", "self"] }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("translation_attempt_run_id_idx").on(t.runId)],
);

/**
 * A Friend Request waiting for an answer, from `senderId` to `recipientId`.
 * A pair of Learners has at most one, whichever way it goes.
 */
export const friendRequest = pgTable(
  "friend_request",
  {
    senderId: uuid("sender_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.senderId, t.recipientId] }),
    uniqueIndex("friend_request_pair_unique").on(
      sql`least(${t.senderId}, ${t.recipientId})`,
      sql`greatest(${t.senderId}, ${t.recipientId})`,
    ),
    index("friend_request_recipient_id_idx").on(t.recipientId, t.createdAt),
    check("friend_request_not_self", sql`${t.senderId} <> ${t.recipientId}`),
  ],
);

/**
 * A Friendship: one row for each pair of friends, the smaller id first so
 * the pair cannot be stored twice.
 */
export const friendship = pgTable(
  "friendship",
  {
    learnerAId: uuid("learner_a_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    learnerBId: uuid("learner_b_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.learnerAId, t.learnerBId] }),
    index("friendship_learner_b_id_idx").on(t.learnerBId),
    check("friendship_ordered_pair", sql`${t.learnerAId} < ${t.learnerBId}`),
  ],
);

/**
 * When `recipientId` last declined a Friend Request from `senderId`: the
 * sender cannot invite them again until 7 days after.
 */
export const friendRequestDecline = pgTable(
  "friend_request_decline",
  {
    senderId: uuid("sender_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    declinedAt: timestamp("declined_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.senderId, t.recipientId] }),
    index("friend_request_decline_recipient_id_idx").on(t.recipientId),
  ],
);

/**
 * A Notification: something that happened which concerns `recipientId`,
 * of a `type` later features add to. `learnerId` is the other Learner it
 * is about, if any. A `friend_request` one points at its Friend Request
 * and goes with it, whether accepted, declined or withdrawn.
 */
export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["friend_request", "friend_request_accepted"] }).notNull(),
    learnerId: uuid("learner_id").references(() => learner.id, { onDelete: "cascade" }),
    /** With `recipientId`, the Friend Request a `friend_request` one is about. */
    friendRequestSenderId: uuid("friend_request_sender_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      name: "notification_friend_request_fk",
      columns: [t.friendRequestSenderId, t.recipientId],
      foreignColumns: [friendRequest.senderId, friendRequest.recipientId],
    }).onDelete("cascade"),
    index("notification_recipient_id_idx").on(t.recipientId, t.createdAt),
  ],
);

/**
 * A Dictation Collection: Dictation Lessons of one kind, such as Hội thoại.
 * Operators manage the list; `position` orders it. Its slug, made from the
 * first name, stays when the name changes so links keep working.
 */
export const dictationCollection = pgTable(
  "dictation_collection",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("dictation_collection_name_unique").on(sql`lower(${t.name})`),
  ],
);

/**
 * A Dictation Lesson: Dictation Lines to hear and type, at one level, in
 * one Dictation Collection, which cannot be deleted while it has any.
 * Learners only ever see published ones.
 */
export const dictationLesson = pgTable(
  "dictation_lesson",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => dictationCollection.id),
    title: text("title").notNull(),
    level: text("level", {
      enum: ["A1", "A2", "B1", "B2", "C1", "C2"],
    }).notNull(),
    state: text("state", { enum: ["draft", "published", "hidden"] }).notNull(),
    source: text("source", { enum: ["ai", "operator"] }).notNull(),
    /**
     * The YouTube video a Song Lesson's lines are heard from (ADR 0009);
     * null for every other Dictation Lesson.
     */
    youtubeVideoId: text("youtube_video_id"),
    /** Who sings a Song Lesson; null for every other Dictation Lesson. */
    artist: text("artist"),
    /** What it is about, in a short Vietnamese sentence that gives none of its lines away; null when not written. */
    description: text("description"),
    /**
     * Whether its lines were given the Grammar Highlights of its file, which
     * happens once: from then on they are edited in the app (ADR 0016), and
     * those an Operator deleted do not come back.
     */
    grammarFilled: boolean("grammar_filled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [index("dictation_lesson_collection_id_idx").on(t.collectionId)],
);

/** A different way to write the run of words `phrase` of a Dictation Line. */
export type AcceptedSpellingRow = { phrase: string; spelling: string };

/**
 * How a word of a Dictation Line is said, in IPA, in a British and an
 * American accent, with the audio of the word said on its own once made.
 */
export type WordPronunciationRow = {
  word: string;
  uk: string;
  us: string;
  audioUk?: string | null;
  audioUs?: string | null;
};

/**
 * A Grammar Highlight of a Dictation Line (ADR 0016): the code of its
 * Grammar Point, the phrases of the line that use it, in order, and why the
 * line does, in Vietnamese.
 */
export type GrammarHighlightRow = { point: string; phrases: string[]; explanation: string };

/**
 * A Dictation Line: one line of a Dictation Lesson, said by `speaker` in a
 * male or female voice, with audio in a British and an American accent
 * (ADR 0008). A line of a Song Lesson is a line of lyrics: it has no
 * speaker, no voice and no audio of its own (ADR 0009). Once the Lesson
 * is published, (Lesson, position) is the line's fixed identity.
 */
export const dictationLine = pgTable(
  "dictation_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => dictationLesson.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    speaker: text("speaker").notNull(),
    /** Null for a line of a Song Lesson. */
    voice: text("voice", { enum: ["male", "female"] }),
    english: text("english").notNull(),
    vietnamese: text("vietnamese").notNull(),
    acceptedSpellings: jsonb("accepted_spellings")
      .$type<AcceptedSpellingRow[]>()
      .notNull(),
    /** How each word of `english` is said, in order; empty when not known. */
    pronunciations: jsonb("pronunciations")
      .$type<WordPronunciationRow[]>()
      .notNull()
      .default([]),
    /** Never any on a line of a Song Lesson. */
    grammarHighlights: jsonb("grammar_highlights")
      .$type<GrammarHighlightRow[]>()
      .notNull()
      .default([]),
    /** The line said in a British accent in its voice; null until made. */
    audioUk: text("audio_uk"),
    /** The line said in an American accent in its voice; null until made. */
    audioUs: text("audio_us"),
    /**
     * When a line of a Song Lesson starts in its video, in milliseconds;
     * null until an Operator marks it, and for every other Dictation Line.
     */
    startMs: integer("start_ms"),
  },
  (t) => [
    unique("dictation_line_lesson_id_position_unique").on(
      t.lessonId,
      t.position,
    ),
  ],
);

/**
 * A Dictation Run: one go of a Learner at a Dictation Lesson from its
 * start. It begins with the first line they finish and is completed once
 * every line has an outcome; redoing the Lesson begins the next one.
 */
export const dictationRun = pgTable(
  "dictation_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => dictationLesson.id, { onDelete: "cascade" }),
    /** Which of the Learner's runs of the Lesson it is, from 1. */
    number: integer("number").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    unique("dictation_run_learner_id_lesson_id_number_unique").on(
      t.learnerId,
      t.lessonId,
      t.number,
    ),
    uniqueIndex("dictation_run_unfinished_unique")
      .on(t.learnerId, t.lessonId)
      .where(sql`${t.completedAt} is null`),
  ],
);

/**
 * How a Dictation Line went in a Dictation Run: typed right without any
 * word of the answer, or with the answer seen. A line without one is not
 * done. The first outcome stays.
 */
export const dictationLineOutcome = pgTable(
  "dictation_line_outcome",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => dictationRun.id, { onDelete: "cascade" }),
    lineId: uuid("line_id")
      .notNull()
      .references(() => dictationLine.id, { onDelete: "cascade" }),
    outcome: text("outcome", { enum: ["typed-right", "answer-seen"] }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.runId, t.lineId] })],
);

/**
 * A Line Note: what a Learner wrote down for themself about a Dictation
 * Line. It belongs to the line, not to a Dictation Run, so it stays when
 * they redo the Lesson. A line has none rather than a blank one.
 */
export const dictationLineNote = pgTable(
  "dictation_line_note",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    lineId: uuid("line_id")
      .notNull()
      .references(() => dictationLine.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.lineId] })],
);

/**
 * A Grammar Lesson: one Grammar Point, or a few close ones, at one CEFR level, with an
 * explanation in Vietnamese and Grammar Examples (ADR 0013). Lessons of a
 * level follow `position`, the order an Operator sets. Learners only ever
 * see published ones; the slug names the page of one.
 */
export const grammarLesson = pgTable(
  "grammar_lesson",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    /** What an Operator names it, such as "Câu bị động cơ bản". */
    title: text("title").notNull(),
    level: text("level", { enum: ["A1", "A2", "B1", "B2", "C1", "C2"] }).notNull(),
    position: integer("position").notNull(),
    state: text("state", { enum: ["draft", "published", "hidden"] }).notNull(),
    source: text("source", { enum: ["ai", "operator"] }).notNull(),
    explanation: text("explanation").notNull(),
    /** The Grammar Points it teaches, by their codes in the catalogue (ADR 0016). */
    points: text("points").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [index("grammar_lesson_level_position_idx").on(t.level, t.position)],
);

/**
 * An example sentence of a Grammar Lesson, in order. `english` marks the
 * words the grammar point is about between double asterisks, as in
 * "She **is reading** a book."; the audio says it without them.
 */
export const grammarExample = pgTable(
  "grammar_example",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => grammarLesson.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    english: text("english").notNull(),
    vietnamese: text("vietnamese").notNull(),
    /** The sentence said in a British accent; null until made. */
    audioUk: text("audio_uk"),
    /** The sentence said in an American accent; null until made. */
    audioUs: text("audio_us"),
  },
  (t) => [unique("grammar_example_lesson_id_position_unique").on(t.lessonId, t.position)],
);

/**
 * What a Grammar Exercise holds beyond its prompt, by its kind: for a
 * multiple choice one, its four options and which of them is right; for a
 * gap one, the answers accepted in its gap; for an error correction one,
 * the right sentences accepted; for a rewriting one, what to do with the
 * sentence of its prompt, and the sentences accepted; for a word order one,
 * its pieces, the punctuation that ends the sentence, and every right order
 * of the pieces, each as their texts; for a cloze one, the answers accepted in
 * each gap of its text, in order; for a right-or-wrong one, whether the
 * sentence of its prompt is correct, and when not the corrections accepted;
 * for a matching one, the halves that go together.
 */
export type GrammarExerciseDataRow =
  | { kind: "choice"; options: string[]; answer: number }
  | { kind: "gap"; answers: string[] }
  | { kind: "correction"; answers: string[] }
  | { kind: "rewrite"; instruction: string; answers: string[] }
  | { kind: "order"; pieces: string[]; end: string; orders: string[][] }
  | { kind: "cloze"; gaps: string[][] }
  | { kind: "judge"; correct: boolean; corrections: string[] }
  | { kind: "matching"; pairs: { left: string; right: string }[] };

/**
 * A Grammar Exercise of a Grammar Lesson, in order: its prompt, what its
 * kind needs in `data`, and the short explanation in Vietnamese a Learner
 * reads once they have answered it.
 */
export const grammarExercise = pgTable(
  "grammar_exercise",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => grammarLesson.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: text("kind", { enum: ["choice", "gap", "order", "correction", "rewrite", "cloze", "judge", "matching"] }).notNull(),
    prompt: text("prompt").notNull(),
    data: jsonb("data").$type<GrammarExerciseDataRow>().notNull(),
    explanation: text("explanation").notNull(),
    /** How hard it is, from 1, easy, to 3, hard. */
    difficulty: integer("difficulty").$type<1 | 2 | 3>().notNull().default(1),
    /** The code of the Grammar Point it is about, one of those its lesson teaches; null while the lesson teaches none. */
    point: text("point"),
  },
  (t) => [unique("grammar_exercise_lesson_id_position_unique").on(t.lessonId, t.position)],
);

/**
 * A Grammar Run: one go of a Learner at a Grammar Lesson from its start; or
 * a Mixed Grammar Run, one of a group of Grammar Points that `mix` names,
 * whose exercises come from the lessons that teach them; or a Placement
 * Test, one of a CEFR `level`, whose exercises come from each of its lessons.
 * `exerciseIds` keeps the Grammar Exercises it is made of, in the order it
 * shows them, fixed when it begins; a completed run still lists one removed
 * since. `shuffles` keeps, by Grammar Exercise id, the order its options, its
 * pieces, or its right halves, are shown in, so a run picked up again shows them the same. It
 * is completed once every exercise is answered, and keeps its score: how many were right of
 * how many there were, and whether that completes the lesson. A Learner has at most one run of a lesson, of a
 * group, and of a level, not completed.
 */
export const grammarRun = pgTable(
  "grammar_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    /** The lesson it is of; null for a Mixed Grammar Run and a Placement Test. */
    lessonId: uuid("lesson_id").references(() => grammarLesson.id, { onDelete: "cascade" }),
    /** The code of the group of Grammar Points a Mixed Grammar Run is of, from the catalogue in packages/core/src/grammar-mix.ts; null for any other run. */
    mix: text("mix"),
    /** The CEFR level a Placement Test is of; null for any other run. */
    level: text("level", { enum: ["A1", "A2", "B1", "B2", "C1", "C2"] }),
    exerciseIds: uuid("exercise_ids").array().notNull(),
    shuffles: jsonb("shuffles").$type<Record<string, number[]>>().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** How many exercises were answered right; null until completed. */
    rightCount: integer("right_count"),
    /** How many exercises the run had; null until completed. */
    exerciseCount: integer("exercise_count"),
    /**
     * Whether the run completes its lesson; null until completed. True of
     * every run from before there was a pass mark, whatever its score. A
     * completed run with null is one the app of the release before saved,
     * so it counts as true. Always null for a Mixed Grammar Run and a
     * Placement Test, which complete no lesson.
     */
    passed: boolean("passed"),
  },
  (t) => [
    index("grammar_run_learner_id_lesson_id_idx").on(t.learnerId, t.lessonId),
    uniqueIndex("grammar_run_unfinished_unique")
      .on(t.learnerId, t.lessonId)
      .where(sql`${t.completedAt} is null`),
    uniqueIndex("grammar_run_unfinished_mix_unique")
      .on(t.learnerId, t.mix)
      .where(sql`${t.completedAt} is null`),
    uniqueIndex("grammar_run_unfinished_level_unique")
      .on(t.learnerId, t.level)
      .where(sql`${t.completedAt} is null`),
    check("grammar_run_one_subject", sql`num_nonnulls(${t.lessonId}, ${t.mix}, ${t.level}) = 1`),
  ],
);

/**
 * A Grammar Lesson a Learner showed they know by passing a Placement Test.
 * It stays so whatever they do later; once they complete the lesson, that
 * is what counts.
 */
export const grammarKnownLesson = pgTable(
  "grammar_known_lesson",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => grammarLesson.id, { onDelete: "cascade" }),
    /** When the first Placement Test that showed it was completed. */
    knownAt: timestamp("known_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.lessonId] })],
);

/**
 * What a Learner answered to a Grammar Exercise, by its kind: the option
 * chosen, as the exercise numbers them; what they typed; its
 * pieces in the order they put them, as the exercise numbers them; what
 * they typed in each gap of a text, and whether each was right then; whether
 * they judged a sentence correct, with their correction when not; or, for
 * each left half in order, the right half they matched it with, as the
 * exercise numbers its pairs.
 */
export type GrammarAnswerRow =
  | { kind: "choice"; option: number }
  | { kind: "gap" | "correction" | "rewrite"; text: string }
  | { kind: "order"; pieces: number[] }
  | { kind: "cloze"; texts: string[]; rights: boolean[] }
  | { kind: "judge"; judged: true }
  | { kind: "judge"; judged: false; text: string }
  | { kind: "matching"; matches: number[] };

/** A Learner's answer to a Grammar Exercise in a Grammar Run. Each exercise is answered once in a run. */
export const grammarAnswer = pgTable(
  "grammar_answer",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => grammarRun.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => grammarExercise.id, { onDelete: "cascade" }),
    answer: jsonb("answer").$type<GrammarAnswerRow>().notNull(),
    right: boolean("right").notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.runId, t.exerciseId] })],
);

/**
 * When a Grammar Exercise a Learner answered wrong comes back in Grammar
 * Review (ADR 0018). An exercise never answered wrong has no row.
 */
export const grammarReview = pgTable(
  "grammar_review",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => grammarExercise.id, { onDelete: "cascade" }),
    /** How many times in a row it was answered right in Grammar Review since last answered wrong. */
    rights: integer("rights").notNull(),
    /** The date it is due from, in the Learner's timezone; null once it is learned. */
    dueOn: date("due_on"),
    /** When it was last answered wrong, or right in Grammar Review. */
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull(),
    /**
     * How the Learner was last asked it: the order its options, its pieces,
     * or its right halves are shown in, empty for a kind that has none, under
     * an id of its own, which an answer names. Null until they are asked it,
     * and again once it is answered or changed.
     */
    showing: jsonb("showing").$type<{ id: string; shuffle: number[] }>(),
  },
  (t) => [
    primaryKey({ columns: [t.learnerId, t.exerciseId] }),
    index("grammar_review_learner_id_due_on_idx").on(t.learnerId, t.dueOn),
    index("grammar_review_exercise_id_idx").on(t.exerciseId),
  ],
);

/**
 * A Writing Prompt: an English task with its Vietnamese translation, for
 * Learners to write to. `type` is a Writing Type key from the fixed list
 * in packages/core/src/writing-prompt.ts. `ideas` and `usefulWords` may be empty.
 */
export const writingPrompt = pgTable(
  "writing_prompt",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    level: text("level", { enum: ["A1", "A2", "B1", "B2", "C1"] }).notNull(),
    type: text("type", {
      enum: ["dich-cau", "dich-doan", "toeic-writing", "ielts-writing"],
    }).notNull(),
    /** A topic key from the fixed list in packages/core/src/writing-prompt.ts. */
    topic: text("topic", {
      enum: [
        "du-lich", "am-thuc", "van-phong", "nha-cua", "mua-sam", "truong-hoc", "suc-khoe",
        "thoi-tiet", "so-thich", "cong-nghe", "giao-thong", "le-hoi", "moi-truong", "cam-xuc",
      ],
    }).notNull(),
    english: text("english").notNull(),
    vietnamese: text("vietnamese").notNull(),
    minWords: integer("min_words").notNull(),
    maxWords: integer("max_words").notNull(),
    /** A few ideas to write about, in Vietnamese. */
    ideas: jsonb("ideas").$type<string[]>().notNull(),
    /** A few English words worth using. */
    usefulWords: jsonb("useful_words").$type<string[]>().notNull(),
    position: integer("position").notNull(),
    state: text("state", { enum: ["draft", "published", "hidden"] }).notNull(),
    source: text("source", { enum: ["ai", "operator"] }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    index("writing_prompt_level_position_idx").on(t.level, t.position),
    check("writing_prompt_word_range", sql`0 < ${t.minWords} and ${t.minWords} <= ${t.maxWords}`),
  ],
);

/**
 * A Writing: what a Learner writes for a Writing Prompt, seen by them
 * alone. `draft` is the text not yet submitted, kept as they type.
 * `completedAt` is set once the first submission is reviewed; until then
 * the Writing is in progress, and a Learner has at most one such Writing
 * per prompt. A prompt with Writings cannot be deleted.
 */
export const writing = pgTable(
  "writing",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    promptId: uuid("prompt_id")
      .notNull()
      .references(() => writingPrompt.id),
    draft: text("draft").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    index("writing_learner_id_prompt_id_idx").on(t.learnerId, t.promptId),
    index("writing_prompt_id_idx").on(t.promptId),
    uniqueIndex("writing_in_progress_unique")
      .on(t.learnerId, t.promptId)
      .where(sql`${t.completedAt} is null`),
  ],
);

/**
 * How many times a Learner had AI draft Words on a date in their timezone,
 * counting one reserved before each AI call and handed back when it fails.
 */
export const wordDraftUse = pgTable(
  "word_draft_use",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learner.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.day] })],
);

/**
 * How long the audio file at a public URL plays. A file never changes once
 * it is at its URL, so neither does its length; a file with no row here has
 * not been measured.
 */
export const audioLength = pgTable("audio_length", {
  url: text("url").primaryKey(),
  ms: integer("ms").notNull(),
});
