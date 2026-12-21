"use server";

import { refresh } from "next/cache";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

/** Sets the accent whose IPA the signed-in Learner sees. */
export async function setAccentAction(accent: unknown): Promise<void> {
  if (accent !== "uk" && accent !== "us") throw new Error("Unknown accent");
  const { learner } = await requireLearner();
  await core.setAccent(learner.id, accent);
  refresh();
}
