/**
 * The Grammar Points of Flumii, grouped by what they are about (ADR 0016).
 * The list is fixed and changes through a pull request. Each key is
 * stable, kept on Grammar Lessons and written in content files; the name
 * is what people read, and no two points share one. A point may have no
 * Grammar Lesson yet. Renaming a key or merging two points must also move
 * what uses them.
 */
export const GRAMMAR_POINTS = [
  // Sentences and questions
  { key: "to-be", name: "Động từ to be" },
  { key: "there-is-are", name: "There is, there are" },
  { key: "wh-questions", name: "Câu hỏi với từ để hỏi" },
  { key: "imperatives", name: "Câu mệnh lệnh" },
  { key: "lets", name: "Let's: rủ cùng làm" },
  { key: "question-tags", name: "Câu hỏi đuôi" },
  { key: "indirect-questions", name: "Câu hỏi gián tiếp" },
  { key: "exclamations", name: "Câu cảm thán" },

  // Nouns, pronouns and what stands before them
  { key: "subject-pronouns", name: "Đại từ nhân xưng làm chủ ngữ" },
  { key: "object-pronouns", name: "Đại từ nhân xưng làm tân ngữ" },
  { key: "possessive-adjectives", name: "Tính từ sở hữu" },
  { key: "possessive-s", name: "Sở hữu cách với 's" },
  { key: "reflexive-pronouns", name: "Đại từ phản thân" },
  { key: "demonstratives", name: "This, that, these, those" },
  { key: "articles", name: "Mạo từ a, an, the" },
  { key: "plural-nouns", name: "Danh từ số nhiều" },
  { key: "countable-uncountable", name: "Danh từ đếm được và không đếm được" },
  { key: "quantifiers", name: "Từ chỉ số lượng: some, any, much, many" },

  // Adjectives, adverbs and prepositions
  { key: "adverbs-of-frequency", name: "Trạng từ chỉ tần suất" },
  { key: "prepositions-of-time", name: "Giới từ chỉ thời gian: in, on, at" },
  { key: "prepositions-of-place", name: "Giới từ chỉ nơi chốn" },
  { key: "comparatives", name: "So sánh hơn" },
  { key: "superlatives", name: "So sánh nhất" },
  { key: "as-as", name: "So sánh bằng: as … as" },
  { key: "too-enough", name: "Too và enough" },
  { key: "so-such-that", name: "So … that, such … that" },

  // Tenses
  { key: "present-simple", name: "Thì hiện tại đơn" },
  { key: "present-continuous", name: "Thì hiện tại tiếp diễn" },
  { key: "past-simple", name: "Thì quá khứ đơn" },
  { key: "past-continuous", name: "Thì quá khứ tiếp diễn" },
  { key: "going-to", name: "Tương lai với be going to" },
  { key: "will", name: "Tương lai với will" },
  { key: "present-perfect", name: "Thì hiện tại hoàn thành" },
  { key: "present-perfect-continuous", name: "Thì hiện tại hoàn thành tiếp diễn" },
  { key: "past-perfect", name: "Thì quá khứ hoàn thành" },
  { key: "future-continuous", name: "Thì tương lai tiếp diễn" },
  { key: "future-perfect", name: "Thì tương lai hoàn thành" },

  // Modal verbs and what works like them
  { key: "can", name: "Can: có thể, biết làm" },
  { key: "could", name: "Could: đã có thể, nhờ lịch sự" },
  { key: "must", name: "Must: phải, cấm" },
  { key: "have-to", name: "Have to: phải, không cần" },
  { key: "should", name: "Should: nên" },
  // For what may happen; working out what is true from signs is modals-of-deduction.
  { key: "might", name: "Might và may: có lẽ" },
  { key: "had-better", name: "Had better: nên, kẻo" },
  { key: "would-like", name: "Would like: muốn, mời" },
  { key: "be-supposed-to", name: "Be supposed to: đáng lẽ phải" },
  { key: "used-to", name: "Used to: thói quen trong quá khứ" },
  { key: "be-used-to", name: "Be used to, get used to: quen với" },
  { key: "modals-of-deduction", name: "Suy đoán với must, might, can't" },
  { key: "past-modals", name: "Should have, could have: tiếc việc đã qua" },

  // Verb patterns
  { key: "gerund-infinitive", name: "V-ing hay to V" },
  { key: "infinitive-of-purpose", name: "To V chỉ mục đích" },
  { key: "make-let", name: "Make và let: bắt, để ai làm" },
  { key: "causative", name: "Have something done: nhờ, thuê làm" },
  { key: "passive-voice", name: "Câu bị động" },
  { key: "reported-speech", name: "Câu gián tiếp: thuật lại lời nói" },

  // Joining clauses
  { key: "reason-clauses", name: "Because, so: nguyên nhân và kết quả" },
  { key: "concession-clauses", name: "Although, despite: mặc dù" },
  { key: "time-clauses", name: "Mệnh đề thời gian: when, before, until" },
  { key: "relative-clauses", name: "Mệnh đề quan hệ" },
  { key: "participle-clauses", name: "Mệnh đề phân từ" },

  // Conditions and things that are not real
  { key: "zero-conditional", name: "Câu điều kiện loại 0" },
  { key: "first-conditional", name: "Câu điều kiện loại 1" },
  { key: "second-conditional", name: "Câu điều kiện loại 2" },
  { key: "third-conditional", name: "Câu điều kiện loại 3" },
  { key: "mixed-conditionals", name: "Câu điều kiện hỗn hợp" },
  { key: "inverted-conditionals", name: "Đảo ngữ trong câu điều kiện" },
  { key: "unless", name: "Unless: trừ khi" },
  { key: "wish-if-only", name: "Wish và if only" },
  { key: "would-rather", name: "Would rather: thích hơn" },
  { key: "its-time", name: "It's time: đến lúc" },
  { key: "as-if", name: "As if: như thể" },
  { key: "subjunctive", name: "Giả định cách" },

  // Emphasis
  { key: "inversion", name: "Đảo ngữ để nhấn mạnh" },
  { key: "cleft-sentences", name: "Câu chẻ để nhấn mạnh" },
  { key: "emphatic-do", name: "Do, does, did để nhấn mạnh" },
] as const;

export type GrammarPoint = (typeof GRAMMAR_POINTS)[number];
export type GrammarPointKey = GrammarPoint["key"];

/** Whether the catalogue has a Grammar Point `key`. */
export function isGrammarPointKey(key: unknown): key is GrammarPointKey {
  return GRAMMAR_POINTS.some((point) => point.key === key);
}

/** Thrown when a Grammar Lesson is given Grammar Points the catalogue does not have. */
export class GrammarPointError extends Error {
  constructor(public readonly unknown: string[]) {
    super(`No Grammar Point ${unknown.map((key) => `"${key}"`).join(", ")}`);
    this.name = "GrammarPointError";
  }
}
