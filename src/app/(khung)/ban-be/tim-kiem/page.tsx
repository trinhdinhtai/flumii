import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search, UserSearch } from "lucide-react";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { RelationshipButton } from "@/components/relationship-button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { isSearchable, SEARCH_LIMIT, SEARCH_MIN_LENGTH } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { FriendSuggestionList } from "../friend-suggestions";
import { SearchBox } from "../search-box";

export const metadata: Metadata = { title: "Tìm bạn · Flumii" };

type Props = PageProps<"/ban-be/tim-kiem">;

/**
 * The Tìm bạn tab: Learners found by name, with the term in the address,
 * and Friend Suggestions while nothing is searched.
 */
export default function FindFriendsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FindFriends searchParams={searchParams} />
    </Suspense>
  );
}

async function FindFriends({ searchParams }: { searchParams: Props["searchParams"] }) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
  return (
    <div className="flex flex-col gap-4">
      <SearchBox placeholder="Tìm theo tên, ví dụ: Ngọc Hân" label="Tìm bạn học theo tên" />
      <Suspense key={query} fallback={<PageSkeleton />}>
        <Results query={query} />
      </Suspense>
    </div>
  );
}

async function Results({ query }: { query: string }) {
  if (!isSearchable(query)) return <Suggestions />;

  const { learner } = await requireLearner();
  const { learners, hasMore } = await core.searchLearners(learner.id, query);

  if (learners.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UserSearch aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Không tìm thấy ai tên “{query}”</EmptyTitle>
          <EmptyDescription>Thử gõ một phần khác của tên.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label="Kết quả tìm kiếm"
        className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10"
      >
        {learners.map((found) => (
          <li key={found.learnerId} className="flex items-center gap-3 px-4 py-3">
            <Link
              href={profilePath(found.learnerId)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <LearnerAvatar name={found.name} image={found.image} />
              <span className="truncate font-medium hover:underline">{found.name}</span>
            </Link>
            <RelationshipButton
              learnerId={found.learnerId}
              name={found.name}
              status={found.status}
              size="sm"
              canUnfriend={false}
              quiet
            />
          </li>
        ))}
      </ul>
      {hasMore && (
        <p className="text-sm text-muted-foreground">
          Chỉ hiện {SEARCH_LIMIT} người đầu tiên. Hãy gõ cụ thể hơn.
        </p>
      )}
    </div>
  );
}

/**
 * Friend Suggestions (Những người bạn có thể biết), shown while nothing
 * is searched: friends of friends first, then Learners who studied lately.
 * With none, how to search instead.
 */
async function Suggestions() {
  const { learner } = await requireLearner();
  const suggestions = await core.friendSuggestions(learner.id);

  if (suggestions.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Search aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Tìm bạn học</EmptyTitle>
          <EmptyDescription>
            Gõ ít nhất {SEARCH_MIN_LENGTH} ký tự của tên. Không cần gõ dấu.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return <FriendSuggestionList suggestions={suggestions} />;
}
