/** The parts of speech a Word may have. */
export const PARTS_OF_SPEECH = [
  "n",
  "v",
  "adj",
  "adv",
  "prep",
  "conj",
  "pron",
  "art",
  "det",
  "num",
  "interj",
  "phrase",
  "phrasal verb",
];

/** A part of speech as Learners read it. */
const LABELS: Record<string, string> = {
  n: "danh từ",
  v: "động từ",
  adj: "tính từ",
  adv: "trạng từ",
  prep: "giới từ",
  conj: "liên từ",
  pron: "đại từ",
  art: "mạo từ",
  det: "từ hạn định",
  num: "số từ",
  interj: "thán từ",
  phrase: "cụm từ",
  "phrasal verb": "cụm động từ",
};

/** The name of a Word's `partOfSpeech` on screen, in the app and the Extension alike. */
export function partOfSpeechLabel(partOfSpeech: string): string {
  return LABELS[partOfSpeech] ?? partOfSpeech;
}
