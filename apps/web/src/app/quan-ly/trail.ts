import { BookOpenText, FileText, GraduationCap, Headphones, PenLine } from "lucide-react";
import type { Crumb } from "@/app/(khung)/@thanh/page-trail";
import { requireOperator } from "@/server/session";

/** The first step of every Operator trail, with the icons of the navigation. */
export const COURSES: Crumb = { label: "Khoá học", href: "/quan-ly", icon: GraduationCap };
export const PASSAGES: Crumb = { label: "Bài đọc", href: "/quan-ly/bai-doc", icon: FileText };
export const DICTATION: Crumb = { label: "Luyện nghe", href: "/quan-ly/luyen-nghe", icon: Headphones };
export const GRAMMAR: Crumb = { label: "Ngữ pháp", href: "/quan-ly/ngu-phap", icon: BookOpenText };
export const WRITING: Crumb = { label: "Đề viết", href: "/quan-ly/de-viet", icon: PenLine };

/** The page itself, the last step: never a link. */
export function here(label: string): Crumb {
  return { label, href: "#" };
}

/** Khoá học › the Course; the page itself answers an unknown one. */
export async function courseTrail(params: Promise<{ "khoa-hoc": string }>): Promise<Crumb[]> {
  const operator = await requireOperator();
  const course = await operator.getCourse((await params)["khoa-hoc"]);
  if (!course) return [COURSES];
  return [COURSES, { label: course.title, href: `/quan-ly/khoa-hoc/${course.slug}` }];
}

/** Luyện nghe › the Dictation Collection, then `leaf` for a page below it. */
export async function collectionTrail(
  params: Promise<{ bo: string }>,
  leaf?: string,
): Promise<Crumb[]> {
  const operator = await requireOperator();
  const collection = await operator.getDictationCollection((await params).bo);
  if (!collection) return [DICTATION];
  return [
    DICTATION,
    { label: collection.name, href: `/quan-ly/luyen-nghe/${collection.slug}` },
    ...(leaf ? [here(leaf)] : []),
  ];
}
