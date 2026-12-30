import type { GrammarLessonInPath, GrammarLessonListed, GrammarPathLevel } from "@flumii/core";

/** A Grammar Lesson on the path, with how the Learner stands with it; a Visitor has no standing. */
export type PathLesson = GrammarLessonListed & Partial<GrammarLessonInPath>;

/** A Grammar Lesson with its number in its level, which a search keeps. */
export type NumberedLesson = PathLesson & { number: number };

/** A level with the lessons a search leaves in it. */
export type FoundLevel = { level: GrammarPathLevel["level"]; lessons: NumberedLesson[] };

/** The words of `text`, unaccented and in lowercase, with "isn't" as one word: "Câu bị động" is cau, bi, dong. */
function words(text: string): string[] {
  return (
    text
      .normalize("NFD")
      .replace(/[\p{M}'’]/gu, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/** Whether `own` is the `at`-th word of `wanted`, the last of which may be half typed. */
function isWord(own: string | undefined, wanted: string[], at: number): boolean {
  return at === wanted.length - 1 ? (own?.startsWith(wanted[at]) ?? false) : own === wanted[at];
}

/**
 * The part of `path` that matches `query`: the lessons with every word typed
 * in their title, in any order, or with the words one after another in their
 * formula, whose common words ("động từ") would else match by chance. Their
 * summary is not searched: without accents its everyday words pass for others,
 * "thế nào" for "the". Accents and case do not count. Levels left with no lesson are
 * dropped; a query with no words matches everything.
 */
export function searchPath(path: GrammarPathLevel<PathLesson>[], query: string): FoundLevel[] {
  const wanted = words(query);
  const inOrder = (text: string) => {
    const own = words(text);
    return own.some((_, start) => wanted.every((_, at) => isWord(own[start + at], wanted, at)));
  };
  const matches = ({ title, formula }: PathLesson) => {
    if (wanted.length === 0) return true;
    const titleWords = words(title);
    return (
      wanted.every((_, at) => titleWords.some((own) => isWord(own, wanted, at))) ||
      inOrder(formula?.map(({ text }) => text).join("") ?? "")
    );
  };
  return path
    .map(({ level, lessons }) => ({
      level,
      lessons: lessons.map((lesson, i) => ({ ...lesson, number: i + 1 })).filter(matches),
    }))
    .filter(({ lessons }) => lessons.length > 0);
}
