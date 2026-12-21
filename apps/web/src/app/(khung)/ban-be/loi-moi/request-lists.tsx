"use client";

import { useState } from "react";
import Link from "next/link";
import { MailOpen } from "lucide-react";
import { lastActiveLabel } from "@/app/(khung)/nguoi-hoc/[id]/labels";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { RelationshipButton } from "@/components/relationship-button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useShownKey } from "@/hooks/use-shown-key";
import type {
  IncomingFriendRequest,
  OutgoingFriendRequest,
  RelationshipStatus,
} from "@flumii/core";

type Request = IncomingFriendRequest | OutgoingFriendRequest;

/**
 * The Friend Requests waiting for the Learner, then the ones they sent,
 * each newest first.
 *
 * The lists stay as they first came while they are shown: a request just
 * answered leaves them once the page refreshes, but keeps its row, saying
 * what came of it, so the Learner sees their answer went through. Once
 * they leave the page and come back, the lists are as the server has them.
 */
export function RequestLists(props: {
  received: IncomingFriendRequest[];
  sent: OutgoingFriendRequest[];
  /** The Learner's timezone, which counts days in when others were last active. */
  timeZone: string;
}) {
  // Left for another page and back, the lists start again from the server.
  return <KeptLists key={useShownKey()} {...props} />;
}

function KeptLists({
  received,
  sent,
  timeZone,
}: {
  received: IncomingFriendRequest[];
  sent: OutgoingFriendRequest[];
  timeZone: string;
}) {
  const [lists] = useState({ received, sent });

  if (lists.received.length === 0 && lists.sent.length === 0) {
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

  return (
    <div className="flex flex-col gap-8">
      <RequestSection
        id="loi-moi-ket-ban"
        title="Lời mời kết bạn"
        empty="Chưa có ai gửi lời mời cho bạn."
        requests={lists.received}
        status="received"
        timeZone={timeZone}
      />
      <RequestSection
        id="loi-moi-da-gui"
        title="Lời mời đã gửi"
        empty="Bạn không có lời mời nào đang chờ trả lời."
        requests={lists.sent}
        status="sent"
        timeZone={timeZone}
      />
    </div>
  );
}

/** What came of a request once answered, by the Relationship Status it left. */
function outcome(asked: "received" | "sent", now: RelationshipStatus) {
  if (now === "friends") return "Hai bạn đã là bạn bè";
  if (asked === "received") return "Đã từ chối lời mời";
  return "Đã huỷ lời mời";
}

/** One list of Friend Requests under its heading, or `empty` when there are none. */
function RequestSection({
  id,
  title,
  empty,
  requests,
  status,
  timeZone,
}: {
  id: string;
  title: string;
  empty: string;
  requests: Request[];
  status: "received" | "sent";
  timeZone: string;
}) {
  const [answered, setAnswered] = useState<Record<string, RelationshipStatus>>({});
  const now = new Date();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-medium">
        {title}
      </h2>
      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
          {requests.map((request) => {
            const after = answered[request.learnerId];
            return (
              <li key={request.learnerId} className="flex items-center gap-3 px-4 py-3">
                <Link
                  href={profilePath(request.learnerId)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <LearnerAvatar name={request.name} image={request.image} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium hover:underline">{request.name}</span>
                    <span aria-live="polite" className="text-sm text-muted-foreground">
                      {after ? (
                        outcome(status, after)
                      ) : (
                        // The server and the browser may read the clock a minute apart.
                        <time dateTime={request.lastActiveAt.toISOString()} suppressHydrationWarning>
                          {lastActiveLabel(request.lastActiveAt, now, timeZone)}
                        </time>
                      )}
                    </span>
                  </span>
                </Link>
                {after !== "none" && (
                  <RelationshipButton
                    learnerId={request.learnerId}
                    name={request.name}
                    status={after ?? status}
                    size="sm"
                    canUnfriend={false}
                    onStatusChange={(next) =>
                      setAnswered((all) => ({ ...all, [request.learnerId]: next }))
                    }
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
