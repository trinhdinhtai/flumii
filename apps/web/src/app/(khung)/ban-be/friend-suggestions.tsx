"use client";

import { useState } from "react";
import Link from "next/link";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { RelationshipButton } from "@/components/relationship-button";
import { Button } from "@/components/ui/button";
import { useShownKey } from "@/hooks/use-shown-key";
import { timeAgo } from "@/lib/time-ago";
import type { FriendSuggestion, RelationshipStatus } from "@flumii/core";

/**
 * Friend Suggestions (Những người bạn có thể biết) under their heading,
 * each with why they are suggested and a Kết bạn button. With
 * `initialCount`, only that many show at first, and Xem thêm shows the rest.
 *
 * The list stays as it first came while it is shown: someone just invited
 * is no longer suggested once the page refreshes, but keeps their row,
 * with Huỷ lời mời, so the Learner sees the invitation went. Once they
 * leave the page and come back, the list is as the server has it.
 */
export function FriendSuggestionList(props: {
  suggestions: FriendSuggestion[];
  initialCount?: number;
}) {
  // Left for another page and back, the list starts again from the server.
  return <KeptSuggestions key={useShownKey()} {...props} />;
}

function KeptSuggestions({
  suggestions,
  initialCount,
}: {
  suggestions: FriendSuggestion[];
  initialCount?: number;
}) {
  const [all] = useState(suggestions);
  const [expanded, setExpanded] = useState(false);
  const shown = expanded || initialCount === undefined ? all : all.slice(0, initialCount);
  const [statuses, setStatuses] = useState<Record<string, RelationshipStatus>>({});
  return (
    <section aria-labelledby="co-the-biet" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="co-the-biet" className="font-medium">
          Những người bạn có thể biết
        </h2>
        {shown.length < all.length && (
          <Button
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2 shrink-0"
            onClick={() => setExpanded(true)}
          >
            Xem thêm
          </Button>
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
                  {suggestion.mutualFriendCount > 0 ? (
                    `${suggestion.mutualFriendCount} bạn chung`
                  ) : suggestion.lastStudiedAt ? (
                    // The server and the browser may read the clock a minute apart.
                    <time dateTime={suggestion.lastStudiedAt.toISOString()} suppressHydrationWarning>
                      Học {timeAgo(suggestion.lastStudiedAt, new Date()).toLocaleLowerCase("vi")}
                    </time>
                  ) : null}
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
