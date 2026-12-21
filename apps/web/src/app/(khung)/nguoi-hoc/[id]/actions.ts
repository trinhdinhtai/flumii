"use server";

import { refresh } from "next/cache";
import {
  AvatarError,
  AvatarStoreMissingError,
  LearnerNameError,
  MAX_AVATAR_BYTES,
  MAX_LEARNER_NAME,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type RenameState = { error: string | null };

/** Gives the signed-in Learner the name in the form, then refreshes the page. */
export async function renameSelfAction(
  _previous: RenameState,
  formData: FormData,
): Promise<RenameState> {
  const { learner } = await requireLearner();
  const name = formData.get("name");
  try {
    await core.renameLearner(learner.id, typeof name === "string" ? name : "");
  } catch (error) {
    if (error instanceof LearnerNameError) {
      return { error: `Tên không được để trống và dài tối đa ${MAX_LEARNER_NAME} ký tự.` };
    }
    throw error;
  }
  refresh();
  return { error: null };
}

export type AvatarResult = { error: string | null };

/** Makes the picture in the form, field `image`, the signed-in Learner's avatar. */
export async function uploadAvatarAction(formData: FormData): Promise<AvatarResult> {
  const { learner } = await requireLearner();
  const file = formData.get("image");
  if (!(file instanceof Blob)) return { error: "Hãy chọn một ảnh." };
  try {
    await core.setAvatar(learner.id, new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof AvatarError) {
      return {
        error: `Ảnh phải là JPG, PNG hoặc WebP, nhỏ hơn ${MAX_AVATAR_BYTES / 1000} KB.`,
      };
    }
    if (error instanceof AvatarStoreMissingError) {
      return { error: "Chưa thể tải ảnh lên lúc này." };
    }
    console.error(error);
    return { error: "Không tải được ảnh lên. Hãy thử lại." };
  }
  refresh();
  return { error: null };
}

/** Takes the signed-in Learner's avatar away; they show their initial again. */
export async function removeAvatarAction(): Promise<AvatarResult> {
  const { learner } = await requireLearner();
  await core.removeAvatar(learner.id);
  refresh();
  return { error: null };
}
