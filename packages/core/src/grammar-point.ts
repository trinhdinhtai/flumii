/**
 * The catalogue of Grammar Points (ADR 0016): each has a fixed code, which
 * content files and the database name it by, and one Vietnamese name, which
 * Learners see. A code in use never changes. One may have no Grammar Lesson
 * yet.
 */
export const GRAMMAR_POINTS = [
  { code: "to-be", name: "Động từ to be" },
  { code: "personal-pronouns", name: "Đại từ nhân xưng" },
  { code: "possessive-adjectives", name: "Tính từ sở hữu" },
  { code: "articles", name: "Mạo từ a, an, the" },
  { code: "plural-nouns", name: "Danh từ số nhiều" },
  { code: "present-simple", name: "Thì hiện tại đơn" },
  { code: "there-is-are", name: "There is và there are" },
  { code: "can", name: "Can: có thể, biết làm" },
  { code: "present-continuous", name: "Thì hiện tại tiếp diễn" },
  { code: "prepositions-of-time", name: "Giới từ chỉ thời gian" },
  { code: "past-simple", name: "Thì quá khứ đơn" },
  { code: "comparatives", name: "So sánh hơn" },
  { code: "superlatives", name: "So sánh nhất" },
  { code: "be-going-to", name: "Tương lai với be going to" },
  { code: "will", name: "Tương lai với will" },
  { code: "present-perfect", name: "Thì hiện tại hoàn thành" },
  { code: "countable-uncountable", name: "Danh từ đếm được và không đếm được" },
  { code: "quantifiers", name: "Từ chỉ số lượng: some, any, much, many" },
  { code: "adverbs-of-frequency", name: "Trạng từ chỉ tần suất" },
  { code: "must-have-to", name: "Must và have to" },
  { code: "past-continuous", name: "Thì quá khứ tiếp diễn" },
  { code: "passive-voice", name: "Câu bị động" },
  { code: "first-conditional", name: "Câu điều kiện loại 1" },
  { code: "second-conditional", name: "Câu điều kiện loại 2" },
  { code: "relative-clauses", name: "Mệnh đề quan hệ" },
  { code: "reported-speech", name: "Câu gián tiếp" },
  { code: "gerund-infinitive", name: "V-ing hay to V" },
  { code: "used-to", name: "Used to: thói quen trong quá khứ" },
  { code: "third-conditional", name: "Câu điều kiện loại 3" },
  { code: "present-perfect-continuous", name: "Thì hiện tại hoàn thành tiếp diễn" },
  { code: "modals-of-deduction", name: "Động từ khuyết thiếu chỉ suy đoán" },
  { code: "wish-if-only", name: "Wish và if only" },
  { code: "inversion", name: "Đảo ngữ để nhấn mạnh" },
  { code: "cleft-sentences", name: "Câu chẻ để nhấn mạnh" },
  { code: "participle-clauses", name: "Mệnh đề phân từ" },
  { code: "subjunctive", name: "Giả định cách" },
  { code: "inverted-conditionals", name: "Đảo ngữ trong câu điều kiện" },
  { code: "mixed-conditionals", name: "Câu điều kiện hỗn hợp" },
  { code: "would-rather", name: "Would rather" },
  { code: "its-time", name: "It's time" },
  { code: "as-if", name: "As if và as though" },
  // Met often in lines to hear, with no Grammar Lesson yet.
  { code: "tag-questions", name: "Câu hỏi đuôi" },
  { code: "indirect-questions", name: "Câu hỏi gián tiếp" },
  { code: "should", name: "Should: lời khuyên" },
  { code: "might", name: "Might: có thể xảy ra" },
] as const satisfies readonly { code: string; name: string }[];

const NAMES = new Map<string, string>(GRAMMAR_POINTS.map(({ code, name }) => [code, name]));

/** The Vietnamese name of the Grammar Point `code`, or null when the catalogue has none. */
export function grammarPointName(code: string): string | null {
  return NAMES.get(code) ?? null;
}
