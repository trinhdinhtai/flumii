"use server";

import { core } from "@/server/core";
import type { Bell } from "@/components/notification-bell";
import { loadBell } from "@/server/notification-bell";
import { requireLearner } from "@/server/session";

/**
 * Marks all the signed-in Learner's Notifications read, as opening the
 * list does. The bell clears its own count, so nothing is refreshed: the
 * list stays as it opened, with what was new still marked new.
 */
export async function markNotificationsReadAction(): Promise<void> {
  const { learner } = await requireLearner();
  await core.markNotificationsRead(learner.id);
}

/**
 * What the bell shows the signed-in Learner now. The frame around the
 * pages stays as it is from page to page, so the bell asks for this itself.
 */
export async function bellAction(): Promise<Bell> {
  const { learner } = await requireLearner();
  return loadBell(learner.id);
}
