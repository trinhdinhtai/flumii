import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Flame, Users } from "lucide-react";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { RelationshipButton } from "@/components/relationship-button";
import { isSearchable, SEARCH_LIMIT, SEARCH_MIN_LENGTH } from "@/core";
import type { Friend, IncomingFriendRequest } from "@/core";
import { timeAgo } from "@/lib/time-ago";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { FriendMenu } from "./friend-menu";
import { FriendSuggestionList } from "./friend-suggestions";
import { SearchBox } from "./search-box";

export const metadata: Metadata = { title: "Bạn bè · Flumii" };

/** How many Friend Requests the Bạn bè tab shows before Xem tất cả. */
const PENDING_REQUESTS_SHOWN = 3;

/** The most Friend Suggestions beside a Learner's friends before Xem thêm. */
const FRIENDS_TAB_SUGGESTIONS = 3;

type Props = PageProps<"/ban-be">;

/**
 * The Bạn bè tab: one name box over the Friend Requests waiting and the
 * Learner's friends, newest Friendship first, 20 a page, with Friend
 * Suggestions beside them on a wide screen. A name in the box finds both
 * the friends and the other Learners it matches.
 */
export default function FriendsPage({ searchParams }: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-x-8">
      <div className="flex min-w-0 flex-col gap-4">
        {/* The box reads the address, which only the request knows. */}
        <Suspense fallback={<Skeleton className="h-9 w-full rounded-lg" />}>
          <SearchBox placeholder="Tìm bạn bè hoặc người học khác" label="Tìm theo tên" />
        </Suspense>
        <Suspense fallback={<PageSkeleton />}>
          <FriendsContent searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense>
        <Suggestions searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** The `q` of the address, trimmed: what the name box searches. */
function queryOf(q: string | string[] | undefined) {
  return (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
}

async function FriendsContent({ searchParams }: { searchParams: Props["searchParams"] }) {
  const [{ trang, q }, { learner }] = await Promise.all([searchParams, requireLearner()]);
  const asked = Number(Array.isArray(trang) ? trang[0] : trang) || 1;
  const query = queryOf(q);
  if (query) return <SearchResults learnerId={learner.id} query={query} page={asked} />;

  const [friendPage, requests] = await Promise.all([
    core.friends(learner.id, { page: asked }),
    core.incomingFriendRequests(learner.id),
  ]);
  const pending = <PendingRequests requests={requests} />;

  if (friendPage.total === 0) {
    return (
      <div className="flex flex-col gap-6">
        {pending}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Chưa có bạn nào</EmptyTitle>
            <EmptyDescription>Kết bạn với những người cùng học trên Flumii.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {pending}
      <p className="text-sm text-muted-foreground">{friendPage.total} người bạn</p>
      <FriendRows friends={friendPage.friends} />
      {friendPage.pageCount > 1 && (
        <Pages page={friendPage.page} pageCount={friendPage.pageCount} query="" />
      )}
    </div>
  );
}

/**
 * What a name finds: the Learner's friends it matches, then other
 * Learners, who need SEARCH_MIN_LENGTH characters.
 */
async function SearchResults({
  learnerId,
  query,
  page,
}: {
  learnerId: string;
  query: string;
  page: number;
}) {
  const [friendPage, others] = await Promise.all([
    core.friends(learnerId, { page, query }),
    isSearchable(query) ? core.searchLearners(learnerId, query) : null,
  ]);
  const strangers = others?.learners.filter((found) => found.status !== "friends") ?? [];

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ket-qua-ban-be" className="flex flex-col gap-3">
        <h2 id="ket-qua-ban-be" className="font-medium">
          Bạn bè
        </h2>
        {friendPage.total === 0 ? (
          <p className="text-sm text-muted-foreground">Không có bạn nào tên “{query}”.</p>
        ) : (
          <>
            <FriendRows friends={friendPage.friends} />
            {friendPage.pageCount > 1 && (
              <Pages page={friendPage.page} pageCount={friendPage.pageCount} query={query} />
            )}
          </>
        )}
      </section>
      <section aria-labelledby="ket-qua-nguoi-hoc" className="flex flex-col gap-3">
        <h2 id="ket-qua-nguoi-hoc" className="font-medium">
          Người học khác
        </h2>
        {!others ? (
          <p className="text-sm text-muted-foreground">
            Gõ ít nhất {SEARCH_MIN_LENGTH} ký tự để tìm người học khác.
          </p>
        ) : strangers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Không tìm thấy ai khác tên “{query}”.</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
              {strangers.map((found) => (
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
            {others.hasMore && (
              <p className="text-sm text-muted-foreground">
                Chỉ hiện {SEARCH_LIMIT} người đầu tiên. Hãy gõ cụ thể hơn.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/**
 * The Friend Requests waiting for the Learner, newest first, so they can
 * answer without leaving the tab: a few, then a link to Lời mời for all.
 */
function PendingRequests({ requests }: { requests: IncomingFriendRequest[] }) {
  if (requests.length === 0) return null;
  const now = new Date();
  return (
    <section aria-labelledby="loi-moi-dang-cho" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="loi-moi-dang-cho" className="font-medium">
          Lời mời kết bạn
        </h2>
        {requests.length > PENDING_REQUESTS_SHOWN && (
          <Link href="/ban-be/loi-moi" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Xem tất cả {requests.length}
          </Link>
        )}
      </div>
      <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {requests.slice(0, PENDING_REQUESTS_SHOWN).map((request) => (
          <li key={request.learnerId} className="flex flex-wrap items-center gap-3 px-4 py-3">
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
              status="received"
              size="sm"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The rows of the friend list: the whole row opens the Profile, but the menu. */
function FriendRows({ friends }: { friends: Friend[] }) {
  return (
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
  );
}

/**
 * Friend Suggestions beside the friend list, or below it on a narrow
 * screen; none while a name is searched. With no friend yet, all of them;
 * with friends, only when some are friends of friends: those first, the
 * rest behind Xem thêm.
 */
async function Suggestions({ searchParams }: { searchParams: Props["searchParams"] }) {
  const [{ q }, { learner }] = await Promise.all([searchParams, requireLearner()]);
  if (queryOf(q)) return null;
  const [suggestions, { total }] = await Promise.all([
    core.friendSuggestions(learner.id),
    core.friends(learner.id),
  ]);
  if (suggestions.length === 0) return null;
  if (total === 0) return <FriendSuggestionList suggestions={suggestions} />;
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
