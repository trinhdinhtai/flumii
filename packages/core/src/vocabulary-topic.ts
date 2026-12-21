/**
 * The Vocabulary Topics a Curated Deck may have, in the order Learners see
 * them (ADR 0004). The list is fixed: each key is a stable, unaccented slug
 * kept on the Deck, and the name is what people read. Every Curated Deck
 * has one (ADR 0005).
 */
export const VOCABULARY_TOPICS = [
  { key: "con-nguoi", name: "Con người & Quan hệ" },
  { key: "cam-xuc", name: "Cảm xúc & Tính cách" },
  { key: "suc-khoe", name: "Cơ thể & Sức khoẻ" },
  { key: "an-uong", name: "Ăn uống" },
  { key: "nha-cua", name: "Nhà cửa & Đời sống" },
  { key: "kinh-te", name: "Kinh tế & Tiền bạc" },
  { key: "giao-duc", name: "Giáo dục" },
  { key: "cong-viec", name: "Công việc" },
  { key: "du-lich", name: "Du lịch & Giao thông" },
  { key: "do-thi", name: "Đô thị & Nơi chốn" },
  { key: "thien-nhien", name: "Thiên nhiên & Môi trường" },
  { key: "khoa-hoc", name: "Khoa học & Công nghệ" },
  { key: "truyen-thong", name: "Truyền thông" },
  { key: "van-hoa", name: "Văn hoá & Nghệ thuật" },
  { key: "the-thao", name: "Thể thao & Giải trí" },
  { key: "xa-hoi", name: "Xã hội & Pháp luật" },
  { key: "thoi-gian", name: "Thời gian & Số lượng" },
  { key: "ngu-phap", name: "Từ ngữ pháp" },
  { key: "hanh-dong", name: "Hành động chung" },
  { key: "tinh-chat", name: "Tính chất & Mô tả" },
  { key: "khai-niem", name: "Khái niệm chung" },
  { key: "khac", name: "Chủ đề khác" },
] as const;

export type VocabularyTopic = (typeof VOCABULARY_TOPICS)[number];
export type VocabularyTopicKey = VocabularyTopic["key"];

/** The Vocabulary Topic `key`, or undefined when the list has none. */
export function vocabularyTopic(key: string): VocabularyTopic | undefined {
  return VOCABULARY_TOPICS.find((topic) => topic.key === key);
}
