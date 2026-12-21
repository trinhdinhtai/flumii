"use server";

import { refresh } from "next/cache";
import { RATINGS, type Rating } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

/** Rates the Card and returns the lá it earned. */
export async function rateAction(wordId: string, rating: Rating): Promise<number> {
  const { learner } = await requireLearner();
  if (typeof wordId !== "string" || !(RATINGS as readonly string[]).includes(rating)) {
    throw new Error("Invalid Rating");
  }

  const xp = await core.rate(learner.id, wordId, rating);
  refresh();
  return xp;
}

/** Takes back the latest Rating and returns whether there was one. */
export async function undoAction(): Promise<boolean> {
  const { learner } = await requireLearner();
  const undone = await core.undoLastRating(learner.id);
  refresh();
  return undone;
}
