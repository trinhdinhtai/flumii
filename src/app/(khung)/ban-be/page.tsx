import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Flame, UserSearch, Users } from "lucide-react";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import type { FriendSuggestion } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { FriendMenu } from "./friend-menu";
import { FriendSuggestionList } from "./friend-suggestions";
import { SearchBox } from "./search-box";

export const metadata: Metadata = { title: "Bạn bè · Flumii" };

/** The most Friend Suggestions under a Learner's friends. */
const FRIENDS_TAB_SUGGESTIONS = 3;

type Props = PageProps<"/ban-be">;

/**
 * The Bạn bè tab: the Learner's friends, newest Friendship first, 20 a
 * page, and on the first a few friends of friends to add; with none yet,
 * Friend Suggestions to start from.
 */
export default function FriendsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FriendList searchParams={searchParams} />
    </Suspense>
  );
}

async function FriendList({ searchParams }: { searchParams: Props["searchParams"] }) {
  const [{ trang, q }, { learner }] = await Promise.all([searchParams, requireLearner()]);
  const asked = Number(Array.isArray(trang) ? trang[0] : trang) || 1;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
  const [{ friends, total, page, pageCount }, suggestions] = await Promise.all([
    core.friends(learner.id, { page: asked, query }),
    core.friendSuggestions(learner.id),
  ]);

  if (total === 0 && !query) {
    return (
      <div className="flex flex-col gap-6">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Chưa có bạn nào</EmptyTitle>
            <EmptyDescription>Kết bạn với những người cùng học trên Flumii.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link
              href="/ban-be/tim-kiem"
              // Kết bạn on the suggestions below is the main action then.
              className={buttonVariants({ variant: suggestions.length > 0 ? "outline" : "default" })}
            >
              <UserSearch aria-hidden data-icon="inline-start" />
              Tìm bạn
            </Link>
          </EmptyContent>
        </Empty>
        {suggestions.length > 0 && <FriendSuggestionList suggestions={suggestions} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SearchBox placeholder="Tìm trong danh sách bạn bè" label="Tìm bạn bè theo tên" />
      {total === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserSearch aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Không có bạn nào tên “{query}”</EmptyTitle>
            <EmptyDescription>Thử gõ một phần khác của tên.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {query ? `Tìm thấy ${total} người` : `${total} người bạn`}
          </p>
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            {friends.map((friend) => (
              <li
                key={friend.learnerId}
                className="relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 has-[a:focus-visible]:bg-muted"
              >
                <LearnerAvatar name={friend.name} image={friend.image} />
                {/* Its ::after covers the row, so all of it opens the Profile but the menu. */}
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    href={profilePath(friend.learnerId)}
                    className="truncate font-medium outline-none after:absolute after:inset-0"
                  >
                    {friend.name}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {friend.studiedToday ? "Đã học hôm nay" : "Chưa học hôm nay"}
                  </span>
                </span>
                {friend.streak > 0 && (
                  <span
                    className={
                      friend.studiedToday
                        ? "flex items-center gap-1 text-sm font-medium tabular-nums text-primary"
                        : "flex items-center gap-1 text-sm font-medium tabular-nums text-muted-foreground"
                    }
                  >
                    <Flame aria-hidden className="size-4" />
                    {friend.streak}
                    <span className="sr-only"> ngày liên tiếp</span>
                  </span>
                )}
                <div className="relative -my-1 -mr-2">
                  <FriendMenu learnerId={friend.learnerId} name={friend.name} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {pageCount > 1 && <Pages page={page} pageCount={pageCount} query={query} />}
      {page === 1 && !query && <MutualSuggestions suggestions={suggestions} />}
    </div>
  );
}

/**
 * Below a Learner's friends, Friend Suggestions when some are friends of
 * friends: those first, the rest behind Xem thêm; nothing otherwise.
 */
function MutualSuggestions({ suggestions }: { suggestions: FriendSuggestion[] }) {
  const mutual = suggestions.filter((suggestion) => suggestion.mutualFriendCount > 0).length;
  if (mutual === 0) return null;
  return (
    <FriendSuggestionList
      suggestions={suggestions}
      initialCount={Math.min(mutual, FRIENDS_TAB_SUGGESTIONS)}
    />
  );
}

/** Links to the other pages of the friend list, keeping its search. */
function Pages({ page, pageCount, query }: { page: number; pageCount: number; query: string }) {
  const href = (n: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (n > 1) params.set("trang", String(n));
    const search = params.toString();
    return search ? `/ban-be?${search}` : "/ban-be";
  };
  return (
    <Pagination aria-label="Các trang danh sách bạn bè">
      <PaginationContent>
        <PaginationItem>
          {page > 1 && (
            <Link href={href(page - 1)} className={buttonVariants({ variant: "ghost" })}>
              <ChevronLeft aria-hidden data-icon="inline-start" />
              Trước
            </Link>
          )}
        </PaginationItem>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
          <PaginationItem key={n}>
            <Link
              href={href(n)}
              aria-current={n === page ? "page" : undefined}
              aria-label={`Trang ${n}`}
              className={buttonVariants({
                size: "icon",
                variant: n === page ? "outline" : "ghost",
              })}
            >
              {n}
            </Link>
          </PaginationItem>
        ))}
        <PaginationItem>
          {page < pageCount && (
            <Link href={href(page + 1)} className={buttonVariants({ variant: "ghost" })}>
              Sau
              <ChevronRight aria-hidden data-icon="inline-end" />
            </Link>
          )}
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
