"use server";

import { refresh } from "next/cache";
import {
  FriendRequestCooldownError,
  FriendRequestNotFoundError,
  FriendshipNotFoundError,
  LearnerNotFoundError,
  SelfFriendRequestError,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type FriendActionResult = { error: string | null };

/** Sends the signed-in Learner's Friend Request to `learnerId`. */
export async function sendFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.sendFriendRequest(learner.id, learnerId), learner.timezone);
}

/** Accepts the Friend Request `learnerId` sent the signed-in Learner. */
export async function acceptFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.acceptFriendRequest(learner.id, learnerId), learner.timezone);
}

/** Declines the Friend Request `learnerId` sent the signed-in Learner. */
export async function declineFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.declineFriendRequest(learner.id, learnerId), learner.timezone);
}

/** Withdraws the signed-in Learner's Friend Request to `learnerId`. */
export async function withdrawFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.withdrawFriendRequest(learner.id, learnerId), learner.timezone);
}

/** Ends the signed-in Learner's Friendship with `learnerId`. */
export async function removeFriendAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.removeFriend(learner.id, learnerId), learner.timezone);
}

/**
 * Runs a change to the Learner's friends, then refreshes the page so its
 * lists and counts show it. A change that cannot be made gives the reason
 * in Vietnamese, with times in the Learner's `timezone`.
 */
async function friendAction(
  change: () => Promise<unknown>,
  timezone: string,
): Promise<FriendActionResult> {
  let error: string | null = null;
  try {
    await change();
  } catch (e) {
    if (e instanceof FriendRequestNotFoundError) error = "Lời mời này không còn nữa.";
    else if (e instanceof FriendshipNotFoundError) error = "Hai bạn không còn là bạn bè.";
    else if (e instanceof LearnerNotFoundError) error = "Không tìm thấy người học này.";
    else if (e instanceof SelfFriendRequestError) error = "Bạn không thể tự kết bạn với mình.";
    else if (e instanceof FriendRequestCooldownError) {
      const when = new Intl.DateTimeFormat("vi-VN", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        day: "numeric",
        month: "numeric",
        year: "numeric",
      }).format(e.retryAt);
      error = `Bạn chưa thể mời lại người này. Hãy thử lại từ ${when}.`;
    } else throw e;
  }
  refresh();
  return { error };
}
