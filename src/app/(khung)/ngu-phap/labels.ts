import {
  Activity,
  ArrowLeftRight,
  BookOpenText,
  CalendarClock,
  CheckCheck,
  Clock,
  Equal,
  GitBranch,
  History,
  KeyRound,
  MapPin,
  MessageCircleQuestion,
  Quote,
  Scale,
  Type,
  User,
  type LucideIcon,
} from "lucide-react";
import type { GrammarLevel } from "@/core";

/** What each CEFR level is called on Ngữ pháp, under its code. */
export const LEVEL_NAMES: Record<GrammarLevel, string> = {
  A1: "Sơ cấp",
  A2: "Sơ trung cấp",
  B1: "Trung cấp",
  B2: "Trung cao cấp",
  C1: "Cao cấp",
  C2: "Thành thạo",
};

/** The icons Grammar Lesson cards show, by what their title is about. */
export const LESSON_ICONS = {
  "tiep dien": Activity,
  "hoan thanh": CheckCheck,
  "qua khu": History,
  "tuong lai": CalendarClock,
  "hien tai": Clock,
  "so sanh": Scale,
  "bi dong": ArrowLeftRight,
  "there is": MapPin,
  "to be": Equal,
  "cau hoi": MessageCircleQuestion,
  "dieu kien": GitBranch,
  "khuyet thieu": KeyRound,
  "tuong thuat": Quote,
  "mao tu": Type,
  "dai tu": User,
  sach: BookOpenText,
} satisfies Record<string, LucideIcon>;

/**
 * Which of LESSON_ICONS a lesson titled `title` shows: the first keyword
 * the title holds, unaccented (so "thì hiện tại hoàn thành" meets "hoàn
 * thành" before "hiện tại"), or a book when it holds none.
 */
export function lessonIconOf(title: string): keyof typeof LESSON_ICONS {
  const plain = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
  const keywords = Object.keys(LESSON_ICONS) as (keyof typeof LESSON_ICONS)[];
  return keywords.find((keyword) => plain.includes(keyword)) ?? "sach";
}
