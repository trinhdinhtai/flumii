import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import { avatars, type AvatarStore } from "./avatar";
import { courses } from "./course";
import { curatedDecks } from "./curated-deck";
import { dailyReviews } from "./daily-review";
import { dictations } from "./dictation";
import { audioLengths } from "./audio-length";
import { dictationImport } from "./dictation-import";
import { dictationNotes } from "./dictation-note";
import { dictationRuns } from "./dictation-run";
import { dictionaries } from "./dictionary";
import { friendships } from "./friendship";
import { grammar } from "./grammar";
import { grammarImport } from "./grammar-import";
import { mixedGrammarRuns } from "./grammar-mixed-run";
import { placementTests } from "./grammar-placement";
import { grammarReviews } from "./grammar-review";
import { grammarRuns } from "./grammar-run";
import { learnSessions } from "./learn-session";
import { notifications } from "./notification";
import { operators } from "./operator";
import { profiles } from "./profile";
import { progresses } from "./progress";
import type { PassageWriter } from "./passage-writer";
import type { DictationWriter } from "./dictation-writer";
import type { WritingPromptWriter } from "./writing-prompt-writer";
import { studyTimes } from "./study-time";
import { topics } from "./topic";
import { translations } from "./translation";
import { writings } from "./writing";
import { wordAudios, type WordAudio } from "./word-audio";
import { wordDefinitions, type DefinitionWriter } from "./word-definition";
import { wordDrafting } from "./word-drafting";
import type { WordWriter } from "./word-writer";
import { personalWords } from "./personal-word";
import { wordLists } from "./word-list";
import { xps } from "./xp";
import { xpConversions } from "./xp-conversion";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export type Clock = { now(): Date };

export type CoreDeps = {
  db: Db;
  clock: Clock;
  /** Writes Passages with AI; missing when no AI is set up. */
  passageWriter?: PassageWriter;
  /** Writes Dictation Lessons with AI; missing when no AI is set up. */
  dictationWriter?: DictationWriter;
  /** Writes Writing Prompts with AI; missing when no AI is set up. */
  writingPromptWriter?: WritingPromptWriter;
  /** Speaks and stores Word audio; missing when no TTS is set up. */
  wordAudio?: WordAudio;
  /** Writes Word Definitions with AI; missing when no AI is set up. */
  definitionWriter?: DefinitionWriter;
  /** Writes Word Drafts for Learners with AI; missing when no AI is set up. */
  wordWriter?: WordWriter;
  /** Keeps uploaded avatars; missing when R2 is not set up. */
  avatarStore?: AvatarStore;
};

export type Learner = typeof schema.learner.$inferSelect;
/** Which IPA and audio a Learner gets: British (`uk`) or American (`us`). */
export type Accent = Learner["accent"];

export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

export function createCore(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    ...avatars(deps),
    ...courses({ db, clock }),
    ...curatedDecks({ db, clock }),
    ...dailyReviews({ db, clock }),
    ...dictations({ db }),
    ...dictationImport({ db, clock }),
    ...audioLengths({ db }),
    ...dictationRuns({ db, clock }),
    ...dictationNotes({ db, clock }),
    ...dictionaries({ db, clock }),
    ...friendships({ db, clock }),
    ...grammar({ db }),
    ...grammarImport(deps),
    ...grammarRuns({ db, clock }),
    ...mixedGrammarRuns({ db, clock }),
    ...placementTests({ db, clock }),
    ...grammarReviews({ db, clock }),
    ...learnSessions({ db, clock }),
    ...notifications({ db, clock }),
    ...profiles({ db, clock }),
    ...progresses({ db, clock }),
    ...operators(deps),
    ...studyTimes({ db, clock }),
    ...topics({ db, clock }),
    ...translations(deps),
    ...wordAudios(deps),
    ...wordDefinitions(deps),
    ...wordDrafting(deps),
    ...wordLists({ db, clock }),
    ...writings({ db, clock }),
    ...personalWords({ db, clock }),
    ...xps({ db, clock }),
    ...xpConversions({ db, clock }),

    /** Returns the user's Learner, creating it with defaults on first sign-in. */
    async ensureLearner(userId: string): Promise<Learner> {
      await db
        .insert(schema.learner)
        .values({
          userId,
          timezone: DEFAULT_TIMEZONE,
          createdAt: clock.now(),
        })
        .onConflictDoNothing({ target: schema.learner.userId });

      const [learner] = await db
        .select()
        .from(schema.learner)
        .where(eq(schema.learner.userId, userId));
      return learner;
    },

    /** Sets the accent of the IPA and audio the Learner gets on a Word. */
    async setAccent(learnerId: string, accent: Accent): Promise<void> {
      await db.update(schema.learner).set({ accent }).where(eq(schema.learner.id, learnerId));
    },
  };
}

export type Core = ReturnType<typeof createCore>;

export { CuratedDeckValidationError } from "./curated-deck-file";
export type { ContentFile, DeckFileWord, LibraryWordInput } from "./curated-deck-file";
export { deckFileWord, wordFromDeckFile } from "./curated-deck-file";
export { DEFINITION_FIELDS } from "./curated-deck-file";
export { PARTS_OF_SPEECH } from "./part-of-speech";
export { NotOperatorError } from "./operator";
export { AvatarError, AvatarStoreMissingError, MAX_AVATAR_BYTES } from "./avatar";
export type { AvatarStore, AvatarType } from "./avatar";
export { LearnerNameError, MAX_LEARNER_NAME } from "./learner-name";
export { BlankTopicNameError, DuplicateTopicError } from "./topic";
export type { Operator } from "./operator";
export { RATINGS } from "./daily-review";
export type {
  DailyReview,
  FsrsState,
  Rating,
  ReviewItem,
  ReviewLogEntry,
  ReviewWord,
} from "./daily-review";
export {
  NEW_WORD_LIMIT,
  NewWordLimitError,
  OVERLOAD_DUE_COUNT,
} from "./learn-session";
export type {
  DeckInProgress,
  DeckWord,
  DeckWordStatus,
  LearnSession,
  LessonResult,
} from "./learn-session";
export { LENGTHS, LEVELS, PassageNotDraftError } from "./passage";
export { AiNotConfiguredError } from "./ai-writing";
export {
  MAX_DRAFTED_TERM_LENGTH,
  MAX_WORD_DRAFTS,
  WORD_DRAFTS_PER_DAY,
  WordDraftFailedError,
  WordDraftLimitError,
  WordDraftNoneError,
  WordDraftTermError,
} from "./word-drafting";
export type { DraftedWords, WordDraftAllowance, WordDrafts } from "./word-drafting";
export type { WordDraft, WordDraftRequest, WordWriter } from "./word-writer";
export {
  MAX_PASSAGES_PER_RUN,
  PassageCountError,
  SENTENCES_BY_LENGTH,
} from "./passage-generation";
export type {
  PassageBatch,
  PassageBatchEstimate,
  PassageRun,
} from "./passage-generation";
export type {
  PassageBrief,
  PassageWriter,
  SentencePair,
  Written,
} from "./passage-writer";
export type {
  AcceptedTranslation,
  Length,
  PublishBlocker,
  PublishResult,
  Level,
  Passage,
  PassageDetails,
  PassageFilter,
  PassageSource,
  PassageState,
  PassageSummary,
  Side,
} from "./passage";
export type { Progress } from "./progress";
export type { Xp } from "./xp";
export type { XpConversion } from "./xp-conversion";
export { learnerDisplayName, NAMELESS_LEARNER } from "./learner-name";
export type { Profile } from "./profile";
export type { Topic } from "./topic";
export type {
  AudioRun,
  AudioStore,
  SpeechSynthesizer,
  WordAudio,
} from "./word-audio";
export { VOCABULARY_TOPICS } from "./vocabulary-topic";
export type {
  VocabularyTopic,
  VocabularyTopicKey,
} from "./vocabulary-topic";
export { DIRECTIONS, MAX_ATTEMPTS, SentenceDoneError } from "./translation";
export type {
  CurrentSentence,
  Direction,
  DoneSentence,
  PassagePractice,
  PassagesToTranslateFilter,
  PassageToTranslate,
  SentenceToTranslate,
  TranslationPreferences,
  TranslationResult,
} from "./translation";
export { cefrLevel, CourseHasDecksError, LEVEL_SCALES } from "./course";
export type { CefrLevel, Course, CourseInput, LevelScale } from "./course";
export { BlankTitleError, DEFINITION_MAX_LENGTH, slugify } from "./content-text";
export { DeckTopicTakenError, LevelNotOnScaleError } from "./curated-deck";
export { WordInDeckError } from "./deck-words";
export {
  LibraryWordExistsError,
  LibraryWordHasCardsError,
  LibraryWordInputError,
} from "./library-word";
export type { LibraryWordDetails } from "./library-word";
export type {
  CuratedDeck,
  CuratedDeckDetails,
  CuratedDeckFilter,
  CuratedDeckGroup,
  CuratedDeckSummary,
  LibraryWord,
  DeckState,
  ImportSummary,
} from "./curated-deck";
export {
  MAX_WORD_LIST_NAME,
  MAX_WORD_LISTS,
  SAVED_LIST_NAME,
  SavedListError,
  WordListLimitError,
  WordListNameError,
  WordListNotFoundError,
  WordNotFoundError,
} from "./word-list";
export type {
  WordListDetails,
  WordListSummary,
  WordListWord,
} from "./word-list";
export {
  PersonalWordInputError,
  PersonalWordNotFoundError,
  WordExistsError,
} from "./personal-word";
export type { PersonalWordInput } from "./personal-word";
export {
  PERSONAL_WORD_ERRORS,
  PERSONAL_WORD_FIELDS,
  personalWordFrom,
  personalWordProblems,
  wordFromDrafts,
} from "./personal-word-form";
export type { PersonalWordProblem } from "./personal-word-form";
export { plainApostrophes } from "./dictation-text";
export { LOOK_UP_PAGE } from "./dictionary";
export { newWordTerm } from "./new-word-term";
export { bareWord, pressedText, soughtTerm, writtenPart } from "./pressed-text";
export type { DictionaryWord, LookUp, PressedWord, PressedWordPart } from "./dictionary";
export {
  askedAbout,
  checkDefinitionAnswers,
  DEFINITION_BATCH_SIZE,
  definitionBatches,
  failedBatch,
  writeDefinitionsInBatches,
} from "./word-definition";
export type {
  Definition,
  DefinitionAnswer,
  DefinitionRequest,
  DefinitionRun,
  DefinitionWriter,
} from "./word-definition";
export { sameWordKey } from "./curated-deck-file";
export {
  FRIENDS_PER_PAGE,
  FriendRequestCooldownError,
  FriendRequestNotFoundError,
  FriendshipNotFoundError,
  isSearchable,
  LearnerNotFoundError,
  SEARCH_LIMIT,
  SEARCH_MIN_LENGTH,
  SelfFriendRequestError,
  SUGGESTION_LIMIT,
} from "./friendship";
export type {
  FoundLearner,
  Friend,
  FriendPage,
  FriendSuggestion,
  IncomingFriendRequest,
  LearnerSearch,
  OutgoingFriendRequest,
  RelationshipStatus,
} from "./friendship";
export type { Notification } from "./notification";
export {
  DictationCollectionHasLessonsError,
  DuplicateDictationCollectionError,
} from "./dictation-collection";
export type { DictationCollection } from "./dictation-collection";
export { DICTATION_LESSON_STATUSES } from "./dictation";
export type {
  DictationCollectionToStudy,
  DictationLessonFilter,
  DictationLessonStatus,
  DictationLessonToStudy,
  DictationLineToStudy,
  OpenedDictationLesson,
  SaidWord,
  SongLineToHear,
  UnfinishedDictationLesson,
} from "./dictation";
export { GRAMMAR_POINTS, grammarPointName } from "./grammar-point";
export { GrammarHighlightError, MAX_GRAMMAR_HIGHLIGHTS_PER_LINE } from "./grammar-highlight";
export type { GrammarHighlight, GrammarHighlightProblem, GrammarHighlightToStudy } from "./grammar-highlight";
export { DictationLineNotRightError } from "./dictation-run";
export { LINE_NOTE_MAX_LENGTH, LineNoteTooLongError } from "./dictation-note";
export type { DictationLineRef } from "./dictation-note";
export type {
  DictationAnswer,
  DictationLineState,
  DictationOutcome,
  DictationProgress,
  DictationRunLine,
} from "./dictation-run";
export { DictationLineAudioError, TtsNotConfiguredError } from "./dictation-line-audio";
export { DictationImportValidationError } from "./dictation-import";
export type { DictationImportSummary } from "./dictation-import";
export {
  DICTATION_LINES,
  DictationLessonCountError,
  MAX_DICTATION_LESSONS_PER_RUN,
} from "./dictation-generation";
export type { DictationBatch, DictationBatchEstimate, DictationDraftResult } from "./dictation-generation";
export { NARRATOR } from "./dictation-writer";
export type {
  DictationBrief,
  DictationStyle,
  DictationWriter,
  WrittenDictationLesson,
  WrittenDictationLine,
} from "./dictation-writer";
export type { DictationAudioFailure, DictationAudioRun } from "./dictation-audio";
export {
  DICTATION_DESCRIPTION_MAX_LENGTH,
  DICTATION_VOICES,
  DictationLessonNotDraftError,
  DictationLineError,
} from "./dictation-lesson";
export type {
  AcceptedSpelling,
  DictationLesson,
  DictationLessonDetails,
  DictationLessonSource,
  DictationLessonState,
  DictationLessonSummary,
  DictationLine,
  DictationLineInput,
  DictationLinePart,
  RequiredLineText,
  DictationLineProblem,
  SongLineInput,
  DictationPublishBlocker,
  DictationPublishResult,
  DictationVoice,
  WordPronunciation,
} from "./dictation-lesson";
export {
  BlankArtistError,
  BlankLyricsError,
  InvalidYoutubeLinkError,
  SONG_COLLECTION_SLUG,
  SongCollectionError,
} from "./song-lesson";
export type { SongLessonInput } from "./song-lesson";
export { songLineClips, songStartProblems } from "./song-timing";
export type { SongLineClip, SongStartProblem } from "./song-timing";
export {
  CHOICE_OPTIONS,
  EXERCISE_DIFFICULTIES,
  ORDER_PIECES_MIN,
  CLOZE_GAPS_MIN,
  MATCHING_PAIRS_MIN,
  GRAMMAR_LEVELS,
  GrammarExampleAudioError,
  GrammarExampleError,
  GrammarExerciseError,
  GrammarExercisePointError,
  GrammarLessonIncompleteError,
  GrammarLessonNotDraftError,
} from "./grammar-lesson";
export type {
  GrammarChoiceInput,
  GrammarClozeInput,
  GrammarCorrectionInput,
  GrammarExample,
  GrammarExercise,
  GrammarExerciseDifficulty,
  GrammarExerciseInput,
  GrammarGapInput,
  GrammarJudgeInput,
  GrammarMatchingInput,
  GrammarOrderInput,
  GrammarPair,
  GrammarRewriteInput,
  GrammarExerciseProblem,
  GrammarExerciseText,
  GrammarExampleInput,
  GrammarLesson,
  GrammarLessonDetails,
  GrammarLessonInput,
  GrammarLessonState,
  GrammarLessonSummary,
  GrammarAudioFailure,
  GrammarAudioRun,
  GrammarExamplePart,
  GrammarPublishBlocker,
  GrammarPublishResult,
  GrammarLevel,
} from "./grammar-lesson";
export { GrammarImportValidationError } from "./grammar-import";
export type { GrammarImportSummary } from "./grammar-import";
export {
  TYPED_ANSWER_MAX,
  exampleParts,
  exercisesCancellingRuns,
  gapCount,
  gapParts,
  isTypedAnswerBlank,
  matchedAnswer,
  matchedGapAnswer,
  matchedOrder,
  textsAroundGaps,
} from "./grammar-text";
export type { ExamplePart } from "./grammar-text";
export type {
  GrammarExampleToStudy,
  GrammarLessonInPath,
  GrammarLessonListed,
  GrammarLessonToStudy,
  GrammarPathLevel,
} from "./grammar";
export { BANK_EXERCISES, FIRST_RUN_KINDS, RUN_EXERCISES } from "./grammar-draw";
export { GrammarExerciseAnsweredError } from "./grammar-answer";
export { GrammarRunCancelledError } from "./grammar-run";
export type {
  GrammarMixToDo,
  MixedGrammarAnswerResult,
  MixedGrammarRunCompleted,
  MixedGrammarRunToDo,
} from "./grammar-mixed-run";
export type {
  PlacementTestAnswerResult,
  PlacementTestCompleted,
  PlacementTestOffer,
  PlacementTestToDo,
} from "./grammar-placement";
export { GrammarReviewStaleError } from "./grammar-review";
export type { GrammarExerciseToReview, GrammarReviewResult, GrammarReviewToDo } from "./grammar-review";
export type {
  GrammarAnswer,
  GrammarAnswered,
  GrammarChoiceAnswered,
  GrammarClozeAnswered,
  GrammarJudgeAnswered,
  GrammarMatchingAnswered,
  GrammarTypedAnswered,
  GrammarOrderAnswered,
  GrammarExerciseToDo,
} from "./grammar-answer";
export type {
  GrammarAnswerResult,
  GrammarLessonStatus,
  GrammarRunCompleted,
  GrammarRunToDo,
  GrammarScore,
  GrammarStanding,
} from "./grammar-run";
export {
  isWordRange,
  isWritingLevel,
  isWritingTopic,
  isWritingType,
  WRITING_LEVELS,
  WRITING_TOPICS,
  WRITING_TYPES,
  WritingPromptHasWritingsError,
  WritingPromptInputError,
} from "./writing-prompt";
export type {
  WritingLevel,
  WritingPrompt,
  WritingPromptFilter,
  WritingPromptInput,
  WritingPromptProblem,
  WritingPromptState,
  WritingPromptSummary,
  WritingTopic,
  WritingTopicKey,
  WritingType,
  WritingTypeKey,
} from "./writing-prompt";
export { countWords } from "./word-count";
export { MAX_WRITING_LENGTH, WritingPromptNotFoundError, WritingTooLongError } from "./writing";
export type {
  OpenedWritingPrompt,
  RandomWritingSentencesFilter,
  WritingPromptsToWriteFilter,
  WritingSentence,
  WritingSentencesFilter,
  WritingPromptToWrite,
  WritingStatus,
} from "./writing";
export {
  MAX_WRITING_PROMPTS_PER_RUN,
  WritingPromptCountError,
  WritingPromptGenerationError,
} from "./writing-prompt-generation";
export type {
  WritingPromptBatch,
  WritingPromptBatchEstimate,
  WritingPromptDraftResult,
} from "./writing-prompt-generation";
export type {
  WritingPromptBrief,
  WritingPromptRequest,
  WritingPromptWriter,
  WrittenWritingPrompt,
} from "./writing-prompt-writer";
