import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { FriendTabs } from "./friend-tabs";

/** The Bạn bè page: the Learner's friends and the Friend Requests sent to them. */
export default function FriendsLayout({ children }: LayoutProps<"/ban-be">) {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Bạn bè</h1>
      <FriendTabs
        requestCount={
          <Suspense>
            <RequestCount />
          </Suspense>
        }
      />
      {children}
    </div>
  );
}

/** How many Friend Requests wait for an answer, or nothing when none do. */
async function RequestCount() {
  const { learner } = await requireLearner();
  const count = await core.incomingFriendRequestCount(learner.id);
  if (count === 0) return null;
  return (
    <Badge className="px-1.5 tabular-nums">
      {count}
      <span className="sr-only"> lời mời kết bạn đang chờ</span>
    </Badge>
  );
}
