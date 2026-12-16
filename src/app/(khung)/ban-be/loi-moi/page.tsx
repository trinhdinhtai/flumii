import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailOpen } from "lucide-react";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { RelationshipButton } from "@/components/relationship-button";
import { timeAgo } from "@/lib/time-ago";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { IncomingFriendRequest, OutgoingFriendRequest } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export const metadata: Metadata = { title: "Lời mời kết bạn · Flumii" };

/**
 * The Lời mời tab: the Friend Requests waiting for the Learner, then the
 * ones the Learner sent that still wait, each newest first.
 */
export default function FriendRequestsPage() {
  return (
    <div className="w-full max-w-2xl">
      <Suspense fallback={<PageSkeleton />}>
        <RequestLists />
      </Suspense>
    </div>
  );
}

async function RequestLists() {
  const { learner } = await requireLearner();
  const [received, sent] = await Promise.all([
    core.incomingFriendRequests(learner.id),
    core.outgoingFriendRequests(learner.id),
  ]);

  if (received.length === 0 && sent.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MailOpen aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Không có lời mời nào</EmptyTitle>
          <EmptyDescription>Chưa ai mời bạn, bạn cũng chưa mời ai.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const now = new Date();
  return (
    <div className="flex flex-col gap-8">
      <RequestSection
        id="loi-moi-ket-ban"
        title="Lời mời kết bạn"
        empty="Chưa có ai gửi lời mời cho bạn."
        requests={received}
        status="received"
        now={now}
      />
      <RequestSection
        id="loi-moi-da-gui"
        title="Lời mời đã gửi"
        empty="Bạn không có lời mời nào đang chờ trả lời."
        requests={sent}
        status="sent"
        now={now}
      />
    </div>
  );
}

/** One list of Friend Requests under its heading, or `empty` when there are none. */
function RequestSection({
  id,
  title,
  empty,
  requests,
  status,
  now,
}: {
  id: string;
  title: string;
  empty: string;
  requests: (IncomingFriendRequest | OutgoingFriendRequest)[];
  status: "received" | "sent";
  now: Date;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-medium">
        {title}
      </h2>
      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
          {requests.map((request) => (
            <li key={request.learnerId} className="flex items-center gap-3 px-4 py-3">
              <Link
                href={profilePath(request.learnerId)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <LearnerAvatar name={request.name} image={request.image} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium hover:underline">{request.name}</span>
                  <time
                    dateTime={request.sentAt.toISOString()}
                    className="text-sm text-muted-foreground"
                  >
                    {timeAgo(request.sentAt, now)}
                  </time>
                </span>
              </Link>
              <RelationshipButton
                learnerId={request.learnerId}
                name={request.name}
                status={status}
                size="sm"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
