import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, ChevronRightIcon, UserSearch, Users } from "lucide-react";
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
import { UnfriendButton } from "@/components/unfriend-button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { FriendSuggestionList } from "./friend-suggestions";

export const metadata: Metadata = { title: "Bạn bè · Flumii" };

type Props = PageProps<"/ban-be">;

/**
 * The Bạn bè tab: the Learner's friends, newest Friendship first, 20 a
 * page; with none yet, Friend Suggestions to start from.
 */
export default function FriendsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FriendList searchParams={searchParams} />
    </Suspense>
  );
}

async function FriendList({ searchParams }: { searchParams: Props["searchParams"] }) {
  const [{ trang }, { learner }] = await Promise.all([searchParams, requireLearner()]);
  const asked = Number(Array.isArray(trang) ? trang[0] : trang) || 1;
  const { friends, total, page, pageCount } = await core.friends(learner.id, { page: asked });

  if (total === 0) {
    const suggestions = await core.friendSuggestions(learner.id);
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

  const day = new Intl.DateTimeFormat("vi-VN", {
    timeZone: learner.timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{total} người bạn</p>
      <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {friends.map((friend) => (
          <li key={friend.learnerId} className="flex items-center gap-2 pr-4">
            <Link
              href={profilePath(friend.learnerId)}
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted"
            >
              <LearnerAvatar name={friend.name} image={friend.image} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{friend.name}</span>
                <span className="text-sm text-muted-foreground">
                  Bạn bè từ {day.format(friend.since)}
                </span>
              </span>
              <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground" />
            </Link>
            <UnfriendButton learnerId={friend.learnerId} name={friend.name} size="sm" />
          </li>
        ))}
      </ul>
      {pageCount > 1 && <Pages page={page} pageCount={pageCount} />}
    </div>
  );
}

/** Links to the other pages of the friend list. */
function Pages({ page, pageCount }: { page: number; pageCount: number }) {
  const href = (n: number) => (n === 1 ? "/ban-be" : `/ban-be?trang=${n}`);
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
