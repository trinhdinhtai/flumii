import { CircleCheck, CircleDashed, Clock, TextAlignStart, type LucideIcon } from "lucide-react";
import { DICTATION_LESSON_STATUSES, type DictationLessonStatus, type DictationLessonToStudy } from "@flumii/core";

/** A Dictation Lesson's status as the Learner reads it. */
export const STATUS_LABELS: Record<DictationLessonStatus, string> = {
  "not-started": "Chưa làm",
  "in-progress": "Đang dở",
  completed: "Đã hoàn thành",
};

/** A Dictation Lesson's status as the address spells it. */
export const STATUS_SLUGS: Record<DictationLessonStatus, string> = {
  "not-started": "chua-lam",
  "in-progress": "dang-do",
  completed: "da-hoan-thanh",
};

export const STATUS_SLUG_VALUES = DICTATION_LESSON_STATUSES.map((status) => STATUS_SLUGS[status]);

export function statusFromSlug(slug: string | null | undefined): DictationLessonStatus | undefined {
  return DICTATION_LESSON_STATUSES.find((status) => STATUS_SLUGS[status] === slug);
}

/** A fact on a Dictation card: words, or an icon before `text`, read out as `spoken`. */
export type CardFact = string | { icon: LucideIcon; text: string; spoken: string };

/** How long a Dictation Lesson plays, to the second: "1:16", read out "1 phút 16 giây". */
function lengthFact(ms: number): CardFact {
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return {
    icon: Clock,
    text: `${minutes}:${String(seconds).padStart(2, "0")}`,
    spoken: minutes > 0 ? `${minutes} phút ${seconds} giây` : `${seconds} giây`,
  };
}

/** How far a Learner is with a Dictation Lesson they have begun: "40%", read out "Đang làm 40%". */
export function progressFact(percent: number): CardFact {
  return { icon: CircleDashed, text: `${percent}%`, spoken: `Đang làm ${percent}%` };
}

/**
 * Who sings a Song Lesson, how long a Dictation Lesson is, and how far a
 * Learner is with it, under its title, each fact apart: Adele, 12 (câu),
 * 1:16, 40% (đang làm), 2 (lần hoàn thành).
 */
export function lessonDetail({
  artist,
  lineCount,
  lengthMs,
  status,
  percent,
  completions,
}: Pick<DictationLessonToStudy, "artist" | "lineCount" | "lengthMs" | "status" | "percent" | "completions">): CardFact[] {
  return [
    artist,
    { icon: TextAlignStart, text: `${lineCount}`, spoken: `${lineCount} câu` },
    lengthMs === null ? null : lengthFact(lengthMs),
    status === "in-progress" ? progressFact(percent) : null,
    completions > 0 ? { icon: CircleCheck, text: `${completions}`, spoken: `Hoàn thành ${completions} lần` } : null,
  ].filter((fact): fact is CardFact => Boolean(fact));
}
