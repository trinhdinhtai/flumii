"use server";

import { refresh } from "next/cache";
import { BlankTopicNameError, DuplicateTopicError } from "@flumii/core";
import { requireOperator } from "@/server/session";

export type CreateTopicState = { error: string | null };

export async function createTopicAction(
  _previous: CreateTopicState,
  formData: FormData,
): Promise<CreateTopicState> {
  const operator = await requireOperator();
  try {
    await operator.createTopic(String(formData.get("name") ?? ""));
  } catch (error) {
    if (error instanceof DuplicateTopicError) {
      return { error: "Đã có chủ đề với tên này." };
    }
    if (error instanceof BlankTopicNameError) {
      return { error: "Hãy nhập tên chủ đề." };
    }
    throw error;
  }
  refresh();
  return { error: null };
}
