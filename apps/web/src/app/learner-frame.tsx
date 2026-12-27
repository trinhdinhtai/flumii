import { Suspense, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { NotificationBell } from "@/components/notification-bell";
import { Skeleton } from "@/components/ui/skeleton";
import { UserMenu } from "@/components/user-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenuBadge,
} from "@/components/ui/sidebar";
import { core } from "@/server/core";
import { loadBell } from "@/server/notification-bell";
import { requireLearner } from "@/server/session";
import { FrameScroll } from "./frame-scroll";
import { DictionaryButton, DictionaryProvider } from "./dictionary-dialog";
import { FriendsNav, SidebarNav, TabBar } from "./learner-nav";
import { profilePath } from "./nguoi-hoc/profile-path";
import { LearnerSidebarProvider, SidebarToggle } from "./learner-sidebar";

/**
 * The frame of the Learner's pages, from src/app/(khung)/layout.tsx: a sidebar on
 * wide screens and a tab bar on phones. Study sessions (Ôn tập, a Passage
 * being translated) stay outside it, full screen.
 */
export function LearnerFrame({
  children,
  bar,
}: {
  children: ReactNode;
  /** What a page puts in the bar beside the sidebar button, such as where it sits. */
  bar?: ReactNode;
}) {
  return (
    <DictionaryProvider canDraftWords={core.canDraftWords}>
      <LearnerSidebarProvider>
        {/*
         * Inset: the sidebar sits flat on the white frame, and the page is a
         * frost panel set into it, ringed rather than shadowed (DESIGN.md).
         * Closed, it leaves the screen entirely; there is no icon rail.
         */}
        <Sidebar variant="inset" collapsible="offcanvas">
          <SidebarHeader className="px-4 pt-5 pb-4">
            <Brand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup className="px-3">
              <SidebarNav
                dueBadge={
                  <Suspense>
                    <DueBadge />
                  </Suspense>
                }
              />
            </SidebarGroup>
            <SidebarGroup className="mt-auto px-3">
              <FriendsNav
                requestBadge={
                  <Suspense>
                    <RequestBadge />
                  </Suspense>
                }
              />
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t p-3">
            <Suspense fallback={<AccountSkeleton />}>
              <Account />
            </Suspense>
          </SidebarFooter>
        </Sidebar>

        {/* As tall as the screen less its margins from `md` up, where only FrameScroll scrolls: clipped, not hidden, so a link to an anchor near the end cannot scroll the frame itself. */}
        <SidebarInset className="min-w-0 pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:h-[calc(100svh-(--spacing(4)))] md:overflow-clip md:pb-0 md:peer-data-[variant=inset]:shadow-none md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-foreground/10">
          {/* Stays at the top as the page scrolls, like the tab bar at the bottom. */}
          <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card/95 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 backdrop-blur-sm md:hidden">
            <Brand />
            <div className="flex items-center gap-1.5">
              <DictionaryButton compact />
              <Suspense fallback={<Skeleton className="size-9 rounded-lg" />}>
                <Notifications />
              </Suspense>
              <Suspense fallback={<Skeleton className="size-9 rounded-full" />}>
                <Account compact />
              </Suspense>
            </div>
          </header>
          <FrameScroll>
            {/*
             * The panel's own bar: the button that brings a closed sidebar back,
             * then whatever the page puts beside it. Phones have no button, so
             * there the bar shows only when the page puts something in it.
             * From `md` up it stays as the page scrolls under it, with a rule as
             * wide as the page. It is inside what scrolls, so the scrollbar
             * takes the same room from both.
             */}
            <div className="hidden px-4 pt-6 sm:px-6 has-data-thanh:block md:sticky md:top-0 md:z-20 md:block md:bg-background md:px-10 md:pt-0">
              <div className="flex min-w-0 items-center gap-3 md:border-b md:py-3">
                {/* Out by its padding, so its icon lines up with the page. */}
                <SidebarToggle className="hidden md:-ml-2 md:inline-flex" />
                {/* A page's bar may wait on data; it streams in beside the button. */}
                <Suspense>{bar}</Suspense>
                {/* Phones have these in the header instead. */}
                <div className="ml-auto hidden shrink-0 items-center gap-2 md:-mr-2 md:flex">
                  <DictionaryButton />
                  <Suspense fallback={<Skeleton className="size-9 rounded-lg" />}>
                    <Notifications />
                  </Suspense>
                </div>
              </div>
            </div>
            <div className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:pb-10">
              {children}
            </div>
          </FrameScroll>
        </SidebarInset>
        <TabBar />
      </LearnerSidebarProvider>
    </DictionaryProvider>
  );
}

/** How many Cards are due for Ôn tập today, or nothing when none are. */
async function DueBadge() {
  const { learner } = await requireLearner();
  const { dueCount } = await core.dailyReview(learner.id);
  if (dueCount === 0) return null;
  return (
    <SidebarMenuBadge className="rounded-full bg-primary px-1.5 text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground">
      {dueCount}
      <span className="sr-only"> thẻ đến hạn ôn tập</span>
    </SidebarMenuBadge>
  );
}

/** The bell: the Learner's newest Notifications and how many are unread. */
async function Notifications() {
  const { learner } = await requireLearner();
  return <NotificationBell bell={await loadBell(learner.id)} />;
}

/** How many Friend Requests wait for an answer, or nothing when none do. */
async function RequestBadge() {
  const { learner } = await requireLearner();
  const count = await core.incomingFriendRequestCount(learner.id);
  if (count === 0) return null;
  return (
    <SidebarMenuBadge className="rounded-full bg-primary px-1.5 text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground">
      {count}
      <span className="sr-only"> lời mời kết bạn đang chờ</span>
    </SidebarMenuBadge>
  );
}

/**
 * Who is signed in, as the menu of their account. On phones, which have no
 * sidebar, it also leads to Bạn bè, with how many Friend Requests wait.
 * Operators also get the way to their pages.
 */
export async function Account({ compact = false }: { compact?: boolean }) {
  const { user, learner } = await requireLearner();
  const [requestCount, operator] = await Promise.all([
    compact ? core.incomingFriendRequestCount(learner.id) : 0,
    core.isOperator(user.id),
  ]);
  return (
    <UserMenu
      user={{ name: user.name, email: user.email, image: user.image }}
      profileHref={profilePath(learner.id)}
      friends={compact ? { requestCount } : undefined}
      operator={operator}
      compact={compact}
    />
  );
}

/** The account row while it loads: avatar, name and email. */
export function AccountSkeleton() {
  return (
    <div className="flex items-center gap-3 p-2">
      <Skeleton className="size-8 rounded-full" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  );
}
