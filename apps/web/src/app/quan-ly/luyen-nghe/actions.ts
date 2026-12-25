"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  AiNotConfiguredError,
  BlankArtistError,
  BlankLyricsError,
  BlankTitleError,
  DictationCollectionHasLessonsError,
  DictationLessonCountError,
  DictationLessonNotDraftError,
  MAX_DICTATION_LESSONS_PER_RUN,
  type DictationBatch,
  type DictationBatchEstimate,
  type DictationDraftResult,
  DictationLineAudioError,
  DictationLineError,
  DuplicateDictationCollectionError,
  GrammarHighlightError,
  InvalidYoutubeLinkError,
  SongCollectionError,
  TtsNotConfiguredError,
  type DictationLessonDetails,
  type DictationLineInput,
  type GrammarHighlight,
  type SongLineInput,
} from "@flumii/core";
import { requireOperator } from "@/server/session";
import { isLevel, isUuid } from "../bai-doc/labels";
import {
  audioFailureMessage,
  grammarProblemMessage,
  lineAudioMessage,
  lineProblemMessage,
  publishBlockerMessage,
} from "./labels";

export type FormState = { error: string | null };

function collectionError(error: unknown): string {
  if (error instanceof DuplicateDictationCollectionError) {
    return "Đã có bộ bài nghe với tên này.";
  }
  if (error instanceof BlankTitleError) return "Hãy nhập tên bộ bài nghe.";
  throw error;
}

export async function createCollectionAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const operator = await requireOperator();
  try {
    await operator.createDictationCollection(String(formData.get("name") ?? ""));
  } catch (error) {
    return { error: collectionError(error) };
  }
  refresh();
  return { error: null };
}

export async function renameCollectionAction(id: string, name: string): Promise<FormState> {
  const operator = await requireOperator();
  try {
    await operator.renameDictationCollection(id, name);
  } catch (error) {
    return { error: collectionError(error) };
  }
  refresh();
  return { error: null };
}

export async function moveCollectionAction(id: string, direction: "up" | "down"): Promise<void> {
  const operator = await requireOperator();
  await operator.moveDictationCollection(id, direction);
  refresh();
}

export async function deleteCollectionAction(id: string): Promise<FormState> {
  const operator = await requireOperator();
  try {
    await operator.deleteDictationCollection(id);
  } catch (error) {
    if (error instanceof DictationCollectionHasLessonsError) {
      return {
        error: `Bộ này còn ${error.lessonCount} bài nên chưa xoá được. Hãy chuyển hoặc xoá các bài trước.`,
      };
    }
    if (error instanceof SongCollectionError) {
      return { error: "Bộ Học qua bài hát là nơi duy nhất chứa bài hát nên không xoá được." };
    }
    throw error;
  }
  refresh();
  return { error: null };
}

/** The title, description, level and Collection a form gives, or null when one is missing. */
function detailsFrom(formData: FormData): DictationLessonDetails | null {
  const title = String(formData.get("title") ?? "");
  const level = formData.get("level");
  const collectionId = String(formData.get("collectionId") ?? "");
  if (!isLevel(level) || !isUuid(collectionId)) return null;
  return { title, level, collectionId, description: String(formData.get("description") ?? "") };
}

function detailsError(error: unknown): string {
  if (error instanceof BlankTitleError) return "Hãy nhập tiêu đề bài.";
  if (error instanceof SongCollectionError) return SONG_COLLECTION_ERROR;
  throw error;
}

const SONG_COLLECTION_ERROR = "Bộ Học qua bài hát chỉ chứa bài hát; bài hát cũng không chuyển sang bộ khác được.";

/** Starts a draft Song Lesson from the link, title, singer, level and lyrics a form gives. */
export async function createSongLessonAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const operator = await requireOperator();
  const text = (name: string) => String(formData.get(name) ?? "");
  const level = formData.get("level");
  if (!isLevel(level)) return { error: "Hãy chọn trình độ của bài hát." };
  let path: string;
  try {
    const id = await operator.createSongLesson({
      youtubeLink: text("youtubeLink"),
      title: text("title"),
      artist: text("artist"),
      level,
      lyrics: text("lyrics"),
    });
    path = (await lessonPath(id))!;
  } catch (error) {
    if (error instanceof InvalidYoutubeLinkError) {
      return { error: "Link YouTube không hợp lệ. Hãy dán link của một video, ví dụ https://www.youtube.com/watch?v=…" };
    }
    if (error instanceof BlankTitleError) return { error: "Hãy nhập tên bài hát." };
    if (error instanceof BlankArtistError) return { error: "Hãy nhập tên ca sĩ." };
    if (error instanceof BlankLyricsError) return { error: "Hãy dán lời bài hát: cần ít nhất một dòng." };
    throw error;
  }
  redirect(path);
}

export async function createLessonAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: "Hãy chọn trình độ của bài." };
  let path: string;
  try {
    const id = await operator.createDictationLesson(details);
    path = (await lessonPath(id))!;
  } catch (error) {
    return { error: detailsError(error) };
  }
  redirect(path);
}

/** Where the Operator edits the Dictation Lesson `id`, under its Collection. */
async function lessonPath(id: string): Promise<string | null> {
  const operator = await requireOperator();
  const lesson = await operator.getDictationLesson(id);
  return lesson && `/quan-ly/luyen-nghe/${lesson.collection.slug}/${lesson.id}`;
}

export async function saveLessonDetailsAction(
  id: string,
  currentSlug: string,
  _previous: FormState & { saved?: boolean },
  formData: FormData,
): Promise<FormState & { saved?: boolean }> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: "Hãy chọn bộ bài nghe và trình độ." };
  try {
    await operator.editDictationLessonDetails(id, details);
  } catch (error) {
    return { error: detailsError(error) };
  }
  // A Lesson moved to another Collection now lives under that one's path.
  const path = await lessonPath(id);
  if (path && !path.startsWith(`/quan-ly/luyen-nghe/${currentSlug}/`)) redirect(path);
  refresh();
  return { error: null, saved: true };
}

/** Changes the title and description of the Dictation Lesson `id`, published or not. */
export async function renameLessonAction(
  id: string,
  _previous: FormState & { saved?: boolean },
  formData: FormData,
): Promise<FormState & { saved?: boolean }> {
  const operator = await requireOperator();
  try {
    await operator.renameDictationLesson(id, {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
    });
  } catch (error) {
    return { error: detailsError(error) };
  }
  refresh();
  return { error: null, saved: true };
}

export async function deleteLessonAction(id: string, collectionSlug: string): Promise<void> {
  const operator = await requireOperator();
  await operator.deleteDictationLesson(id);
  redirect(`/quan-ly/luyen-nghe/${collectionSlug}`);
}

export type LineState = {
  errors: string[];
  /** The Grammar Highlights deleted because the line's new English lost their phrases. */
  dropped?: GrammarHighlight[];
};

/**
 * Saves `input` as the line at `position` of `lessonId`, or as a new last
 * line of the draft when `position` is null. Returns why it cannot be
 * saved, including new audio a published line could not get, or which Grammar
 * Highlights went with the old English.
 */
export async function saveLineAction(
  lessonId: string,
  position: number | null,
  input: DictationLineInput,
): Promise<LineState> {
  const operator = await requireOperator();
  let dropped: GrammarHighlight[] = [];
  try {
    if (position === null) await operator.addDictationLine(lessonId, input);
    else dropped = (await operator.editDictationLine(lessonId, position, input)).dropped;
  } catch (error) {
    if (error instanceof DictationLineError) {
      return { errors: error.problems.map(lineProblemMessage) };
    }
    if (error instanceof DictationLineAudioError) {
      return { errors: [lineAudioMessage(error.accents)] };
    }
    if (error instanceof TtsNotConfiguredError) {
      return { errors: ["Chưa cấu hình dịch vụ đọc giọng nên chưa đổi được câu tiếng Anh hay giọng."] };
    }
    throw error;
  }
  refresh();
  return { errors: [], dropped };
}

/** Saves `highlights` as the Grammar Highlights of the line `lineId` of `lessonId`, or says what is wrong with them. */
export async function saveGrammarHighlightsAction(
  lessonId: string,
  lineId: string,
  highlights: GrammarHighlight[],
): Promise<LineState> {
  const operator = await requireOperator();
  try {
    await operator.setGrammarHighlights(lessonId, lineId, highlights);
  } catch (error) {
    if (error instanceof GrammarHighlightError) {
      return { errors: error.problems.map(grammarProblemMessage) };
    }
    throw error;
  }
  refresh();
  return { errors: [] };
}

/** Saves `input` as the line at `position` of the Song Lesson `lessonId`. */
export async function saveSongLineAction(
  lessonId: string,
  position: number,
  input: SongLineInput,
): Promise<LineState> {
  const operator = await requireOperator();
  try {
    await operator.editSongLine(lessonId, position, input);
  } catch (error) {
    if (error instanceof DictationLineError) {
      return { errors: error.problems.map(lineProblemMessage) };
    }
    if (error instanceof DictationLessonNotDraftError) {
      return { errors: ["Bài hát đã đăng nên chưa sửa được dòng lời ở đây."] };
    }
    throw error;
  }
  refresh();
  return { errors: [] };
}

/** Saves when each line of the draft Song Lesson `lessonId` starts, in milliseconds. */
export async function saveSongStartsAction(
  lessonId: string,
  startsMs: (number | null)[],
): Promise<{ error: string | null }> {
  const operator = await requireOperator();
  try {
    await operator.setSongLineStarts(lessonId, startsMs);
  } catch (error) {
    if (error instanceof DictationLessonNotDraftError) {
      return { error: "Bài hát đã đăng nên chưa đổi được mốc ở đây." };
    }
    throw error;
  }
  refresh();
  return { error: null };
}

export async function removeLineAction(lessonId: string, position: number): Promise<void> {
  const operator = await requireOperator();
  await operator.removeDictationLine(lessonId, position);
  refresh();
}

export async function moveLineAction(lessonId: string, from: number, to: number): Promise<void> {
  const operator = await requireOperator();
  await operator.moveDictationLine(lessonId, from, to);
  refresh();
}

export type AudioState = {
  /** Why no audio was made at all, or null. */
  error: string | null;
  made: number;
  /** The audio that could not be made, as the Operator reads it. */
  failed: string[];
};

/** Makes every audio file the Dictation Lesson `lessonId` is missing. */
export async function generateAudioAction(lessonId: string): Promise<AudioState> {
  const operator = await requireOperator();
  try {
    const run = await operator.generateDictationAudio(lessonId);
    refresh();
    return { error: null, made: run.made, failed: run.failed.map(audioFailureMessage) };
  } catch (error) {
    if (error instanceof TtsNotConfiguredError) {
      return {
        error: "Chưa cấu hình dịch vụ đọc giọng và nơi lưu audio nên chưa tạo được audio.",
        made: 0,
        failed: [],
      };
    }
    throw error;
  }
}

/** Publishes the Dictation Lesson `id`, or says everything that still stops it. */
export async function publishLessonAction(id: string): Promise<{ reasons: string[] }> {
  const operator = await requireOperator();
  const result = await operator.publishDictationLesson(id);
  if (!result.published) {
    const song = Boolean((await operator.getDictationLesson(id))?.song);
    return { reasons: result.reasons.map((reason) => publishBlockerMessage(reason, song)) };
  }
  refresh();
  return { reasons: [] };
}

export async function hideLessonAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.hideDictationLesson(id);
  refresh();
}

/** The batch of Dictation Lessons a form asks AI for, or null when it is incomplete. */
function batchFrom(formData: FormData): DictationBatch | null {
  const collectionId = String(formData.get("collectionId") ?? "");
  const level = formData.get("level");
  const count = Number(formData.get("count"));
  if (!isUuid(collectionId) || !isLevel(level) || !Number.isInteger(count)) return null;
  return { collectionId, level, count };
}

const BATCH_ERROR = `Hãy chọn trình độ và số bài (1 đến ${MAX_DICTATION_LESSONS_PER_RUN}).`;

function generationError(error: unknown): string {
  if (error instanceof AiNotConfiguredError) return "Chưa cấu hình AI nên chưa soạn bài được.";
  if (error instanceof DictationLessonCountError) return BATCH_ERROR;
  if (error instanceof SongCollectionError) return "AI không soạn bài cho bộ Học qua bài hát.";
  throw error;
}

export type EstimateLessonsResult =
  | { estimate: DictationBatchEstimate; error?: undefined }
  | { error: string; estimate?: undefined };

/** What asking AI for the Dictation Lessons the form describes is expected to cost. */
export async function estimateLessonsAction(formData: FormData): Promise<EstimateLessonsResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    return { estimate: await operator.estimateDictationBatch(batch) };
  } catch (error) {
    return { error: generationError(error) };
  }
}

export type GenerateLessonsResult =
  | { run: DictationDraftResult; error?: undefined }
  | { error: string; run?: undefined };

/** Asks AI to draft the Dictation Lessons the form describes. */
export async function generateLessonsAction(formData: FormData): Promise<GenerateLessonsResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    const run = await operator.generateDictationLessons(batch);
    refresh();
    return { run };
  } catch (error) {
    return { error: generationError(error) };
  }
}
