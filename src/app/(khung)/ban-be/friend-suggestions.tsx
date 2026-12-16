import Link from "next/link";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { RelationshipButton } from "@/components/relationship-button";
import type { FriendSuggestion } from "@/core";

/**
 * Friend Suggestions (Những người bạn có thể biết) under their heading,
 * each with why they are suggested and a Kết bạn button.
 */
export function FriendSuggestionList({ suggestions }: { suggestions: FriendSuggestion[] }) {
  return (
    <section aria-labelledby="co-the-biet" className="flex flex-col gap-3">
      <h2 id="co-the-biet" className="font-medium">
        Những người bạn có thể biết
      </h2>
      <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {suggestions.map((suggestion) => (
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
              status="none"
              size="sm"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
