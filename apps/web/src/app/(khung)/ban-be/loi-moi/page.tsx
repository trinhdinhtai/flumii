import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { RequestLists } from "./request-lists";

export const metadata: Metadata = { title: "Lời mời kết bạn · Flumii" };

/**
 * The Lời mời tab: the Friend Requests waiting for the Learner, then the
 * ones the Learner sent that still wait, each newest first.
 */
export default function FriendRequestsPage() {
  return (
    <div className="w-full max-w-2xl">
      <Suspense fallback={<PageSkeleton />}>
        <Requests />
      </Suspense>
    </div>
  );
}

async function Requests() {
  const { learner } = await requireLearner();
  const [received, sent] = await Promise.all([
    core.incomingFriendRequests(learner.id),
    core.outgoingFriendRequests(learner.id),
  ]);
  return <RequestLists received={received} sent={sent} timeZone={learner.timezone} />;
}
