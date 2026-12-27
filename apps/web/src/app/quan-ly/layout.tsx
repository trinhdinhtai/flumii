import Link from "next/link";
import { Suspense } from "react";
import { House } from "lucide-react";
import { FrameScroll } from "@/app/frame-scroll";
import { Account, AccountSkeleton } from "@/app/learner-frame";
import { LearnerSidebarProvider } from "@/app/learner-sidebar";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { OperatorSidebarNav, OperatorTabBar } from "./operator-nav";

/**
 * The frame around every Operator page, built like the Learner's
 * (learner-frame.tsx): a sidebar with the kinds of content on wide screens
 * and a tab bar on phones. Each page puts its own bar at the top with
 * OperatorShell.
 */
export default function OperatorLayout({ children }: LayoutProps<"/quan-ly">) {
  return (
    <LearnerSidebarProvider>
      <Sidebar variant="inset" collapsible="offcanvas">
        <SidebarHeader className="gap-1 px-4 pt-5 pb-4">
          <Brand />
          <span className="text-sm text-muted-foreground">Quản lý nội dung</span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-3">
            <OperatorSidebarNav />
          </SidebarGroup>
          <SidebarGroup className="mt-auto px-3">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" render={<Link href="/" />}>
                  <House aria-hidden />
                  <span>Về trang học</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t p-3">
          <Suspense fallback={<AccountSkeleton />}>
            <Account />
          </Suspense>
        </SidebarFooter>
      </Sidebar>

      {/* The same panel as the Learner's: see learner-frame.tsx for why it is clipped. */}
      <SidebarInset className="min-w-0 pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:h-[calc(100svh-(--spacing(4)))] md:overflow-clip md:pb-0 md:peer-data-[variant=inset]:shadow-none md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-foreground/10">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card/95 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 backdrop-blur-sm md:hidden">
          <Brand />
          <div className="flex items-center gap-2">
            <Link href="/" className={buttonVariants({ variant: "ghost" })}>
              <House />
              Về trang học
            </Link>
            <Suspense fallback={<Skeleton className="size-9 rounded-full" />}>
              <Account compact />
            </Suspense>
          </div>
        </header>
        <FrameScroll>{children}</FrameScroll>
      </SidebarInset>
      <OperatorTabBar />
    </LearnerSidebarProvider>
  );
}
