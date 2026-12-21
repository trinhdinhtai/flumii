"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { BlankTitleError, CourseHasDecksError, type CourseInput } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { isLevelScale } from "./labels";

export type CourseFormState = { error: string | null; saved?: boolean };

function courseFrom(formData: FormData): CourseInput | null {
  const title = formData.get("title");
  const levelScale = formData.get("levelScale");
  if (typeof title !== "string" || !isLevelScale(levelScale)) return null;
  return { title, levelScale };
}

function courseErrorMessage(error: unknown): string {
  if (error instanceof BlankTitleError) return "Hãy nhập tên khoá học.";
  if (error instanceof CourseHasDecksError) {
    return "Khoá học đã có bộ từ nên không đổi được thang trình độ.";
  }
  throw error;
}

export async function createCourseAction(
  _previous: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  const operator = await requireOperator();
  const input = courseFrom(formData);
  if (!input) return { error: "Hãy nhập tên và chọn thang trình độ." };
  let slug: string;
  try {
    ({ slug } = await operator.createCourse(input));
  } catch (error) {
    return { error: courseErrorMessage(error) };
  }
  redirect(`/quan-ly/khoa-hoc/${slug}`);
}

export async function editCourseAction(
  slug: string,
  _previous: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  const operator = await requireOperator();
  const input = courseFrom(formData);
  if (!input) return { error: "Hãy nhập tên và chọn thang trình độ." };
  try {
    await operator.editCourse(slug, input);
  } catch (error) {
    return { error: courseErrorMessage(error) };
  }
  refresh();
  return { error: null, saved: true };
}
