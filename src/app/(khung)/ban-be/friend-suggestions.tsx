"use client";

import { useState } from "react";
import Link from "next/link";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { RelationshipButton } from "@/components/relationship-button";
import type { FriendSuggestion, RelationshipStatus } from "@/core";

/**
 * Friend Suggestions (Những người bạn có thể biết) under their heading,
 * each with why they are suggested and a Kết bạn button; with `moreHref`,
 * a Xem thêm link there for the rest.
 *
 * The list stays as it first came while it is shown: someone just invited
 * is no longer suggested once the page refreshes, but keeps their row,
 * with Huỷ lời mời, so the Learner sees the invitation went.
 */
export function FriendSuggestionList({
  suggestions,
  moreHref,
}: {
  suggestions: FriendSuggestion[];
  moreHref?: string;
}) {
  const [shown] = useState(suggestions);
  const [statuses, setStatuses] = useState<Record<string, RelationshipStatus>>({});
  return (
    <section aria-labelledby="co-the-biet" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="co-the-biet" className="font-medium">
          Những người bạn có thể biết
        </h2>
        {moreHref && (
          <Link
            href={moreHref}
            className="rounded-md text-sm text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Xem thêm
          </Link>
        )}
      </div>
      <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {shown.map((suggestion) => (
          <li key={suggestion.learnerId} className="flex items-center gap-3 px-4 py-3">
            <Link
              href={profilePath(suggestion.learnerId)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <LearnerAvatar name={suggestion.name} image={suggestion.image} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium hover:underline">{suggestion.name}</span>
                <span className="text-sm text-muted-foreground">
                  {suggestion.mutualFriendCount > 0
                    ? `${suggestion.mutualFriendCount} bạn chung`
                    : "Mới học gần đây"}
                </span>
              </span>
            </Link>
            <RelationshipButton
              learnerId={suggestion.learnerId}
              name={suggestion.name}
              status={statuses[suggestion.learnerId] ?? "none"}
              size="sm"
              quiet
              onStatusChange={(status) =>
                setStatuses((current) => ({ ...current, [suggestion.learnerId]: status }))
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
