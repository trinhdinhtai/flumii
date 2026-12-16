import { LEVEL_SCALES, type LevelScale } from "@/core";

/**
 * The CEFR level of each level of the IELTS and TOEIC scales, which both
 * run A1 to C1 in scale order.
 */
const SCALE_CEFR = ["A1", "A2", "B1", "B2", "C1"];

/** A part of speech as Learners read it. */
const PARTS_OF_SPEECH: Record<string, string> = {
  n: "danh từ",
  v: "động từ",
  adj: "tính từ",
  adv: "trạng từ",
  prep: "giới từ",
  conj: "liên từ",
  pron: "đại từ",
  det: "từ hạn định",
  num: "số từ",
  interj: "thán từ",
  phrase: "cụm từ",
  "phrasal verb": "cụm động từ",
};

export function partOfSpeechLabel(partOfSpeech: string) {
  return PARTS_OF_SPEECH[partOfSpeech] ?? partOfSpeech;
}

/**
 * A level label of a Course's scale as Learners read it: "B1",
 * "Band 5.5–6.5 (B2)" or "550–784 điểm (B1)".
 */
export function levelLabel(scale: LevelScale, level: string) {
  if (scale === "cefr") return level;
  const range = level.replace("-", "–");
  const cefr = SCALE_CEFR[(LEVEL_SCALES[scale] as readonly string[]).indexOf(level)];
  const label = scale === "ielts" ? `Band ${range}` : `${range} điểm`;
  return cefr ? `${label} (${cefr})` : label;
}

/**
 * A Curated Deck as people read it where Decks of several Courses are
 * listed: its Topic, then its Course and level, as
 * "Ăn uống · TOEIC 120–224 điểm (A1)".
 */
export function deckLabel(deck: {
  topic: { name: string };
  course: { title: string; levelScale: LevelScale };
  level: string;
}) {
  return `${deck.topic.name} · ${deck.course.title} ${levelLabel(deck.course.levelScale, deck.level)}`;
}

/** A level label as a URL path segment: "120-224", "a1" or "5.5-6.5". */
export function levelSlug(level: string) {
  return level.toLowerCase();
}

/** The level of `levels` whose path segment is `slug`, if there is one. */
export function levelOfSlug(levels: readonly string[], slug: string) {
  return levels.find((level) => levelSlug(level) === slug.toLowerCase());
}

/** The page of a Course's level: /tu-vung/toeic/120-224. */
export function bandPath(courseSlug: string, level: string) {
  return `/tu-vung/${courseSlug}/${levelSlug(level)}`;
}

/** A Curated Deck's page: /tu-vung/toeic/120-224/an-uong. */
export function deckPath(deck: {
  course: { slug: string };
  level: string;
  topic: { key: string };
}) {
  return `${bandPath(deck.course.slug, deck.level)}/${deck.topic.key}`;
}

/** A Curated Deck's Learn Session: /tu-vung/toeic/120-224/an-uong/hoc. */
export function learnPath(deck: Parameters<typeof deckPath>[0]) {
  return `${deckPath(deck)}/hoc`;
}

/** Where a Curated Deck's Words are practiced (Luyện lại): …/an-uong/luyen-lai. */
export function practicePath(deck: Parameters<typeof deckPath>[0]) {
  return `${deckPath(deck)}/luyen-lai`;
}

/** The Learner's own Word Lists (Sổ tay từ vựng): /tu-vung/so-tay. */
export const MY_LISTS_PATH = "/tu-vung/so-tay";

/** The Dictionary (Từ điển): /tu-vung/tu-dien. */
export const DICTIONARY_PATH = "/tu-vung/tu-dien";

/** The search box of the Từ điển page, for Ctrl K to find. */
export const DICTIONARY_SEARCH_ID = "tra-tu";

/** A Word in the Dictionary: /tu-vung/tu-dien?tu=book&loai=n. */
export function dictionaryWordPath(word: { term: string; partOfSpeech: string }) {
  return `${DICTIONARY_PATH}?${new URLSearchParams({ tu: word.term, loai: word.partOfSpeech })}`;
}

/** The path segment of "Đã lưu", which every Learner has. */
export const SAVED_LIST_SLUG = "da-luu";

/** A Word List's page: /tu-vung/so-tay/da-luu for Đã lưu, else by the list's id. */
export function wordListPath(list: { id: string; saved: boolean }) {
  return `${MY_LISTS_PATH}/${list.saved ? SAVED_LIST_SLUG : list.id}`;
}

/** Where a Word List's new Words are learned: /tu-vung/so-tay/da-luu/hoc. */
export function wordListLearnPath(list: { id: string; saved: boolean }) {
  return `${wordListPath(list)}/hoc`;
}

/** Where a Word List's learned Words are practiced (Luyện lại): …/da-luu/luyen-lai. */
export function wordListPracticePath(list: { id: string; saved: boolean }) {
  return `${wordListPath(list)}/luyen-lai`;
}
