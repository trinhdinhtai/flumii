"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  BookOpenText,
  ChartColumn,
  Headphones,
  House,
  Languages,
  Library,
  type LucideIcon,
  PenLine,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export type NavItem = {
  href: string;
  label: string;
  /** A shorter label for the narrow tab bar. */
  short: string;
  icon: LucideIcon;
  /** Whether the item is the current page for `pathname`. */
  matches: (pathname: string) => boolean;
  /** Not finished yet: shown dimmed, not a link. */
  soon?: boolean;
  /** Only in the sidebar: the tab bar has room for five, and these are not ready. */
  sidebarOnly?: boolean;
};

/** The places to study. */
const ITEMS: NavItem[] = [
  { href: "/", label: "Trang chủ", short: "Trang chủ", icon: House, matches: (p) => p === "/" },
  {
    href: "/tu-vung",
    label: "Từ vựng",
    short: "Từ vựng",
    icon: Library,
    matches: (p) => p.startsWith("/tu-vung"),
  },
  {
    href: "/luyen-nghe",
    label: "Luyện nghe",
    short: "Luyện nghe",
    icon: Headphones,
    matches: (p) => p.startsWith("/luyen-nghe"),
  },
  {
    href: "/ngu-phap",
    label: "Ngữ pháp",
    short: "Ngữ pháp",
    icon: BookOpenText,
    matches: (p) => p.startsWith("/ngu-phap"),
  },
  {
    href: "/hoc/luyen-viet",
    label: "Luyện viết",
    short: "Viết",
    icon: PenLine,
    matches: (p) => p.startsWith("/hoc/luyen-viet"),
  },
  {
    href: "/hoc/luyen-dich/theo-bai",
    label: "Luyện dịch",
    short: "Dịch",
    icon: Languages,
    matches: (p) => p.startsWith("/hoc/luyen-dich"),
    soon: true,
    sidebarOnly: true,
  },
  {
    href: "/hoc/tien-do",
    label: "Tiến độ",
    short: "Tiến độ",
    icon: ChartColumn,
    matches: (p) => p.startsWith("/hoc/tien-do"),
    soon: true,
    sidebarOnly: true,
  },
];

/** Not a place to study, so apart from them. Phones reach it from the account menu. */
const FRIENDS: NavItem = {
  href: "/ban-be",
  label: "Bạn bè",
  short: "Bạn bè",
  icon: Users,
  matches: (p) => p.startsWith("/ban-be"),
};

/*
 * Below a page with a dynamic param, such as a Deck, the pathname is only
 * known at request time. Until then the menus show no current place.
 */

/** Items of the sidebar, with the badge of each by its href. */
type SidebarItems = { items: NavItem[]; badges: Record<string, ReactNode> };

/** The places to study, as the menu of the desktop sidebar. */
export function SidebarNav({ dueBadge }: {
  /** On Từ vựng: how many Cards Ôn tập has due today. */
  dueBadge: ReactNode;
}) {
  return <SidebarItemsMenu items={ITEMS} badges={{ "/tu-vung": dueBadge }} />;
}

/** Bạn bè, as a menu of its own at the foot of the desktop sidebar. */
export function FriendsNav({ requestBadge }: {
  /** How many Friend Requests wait for an answer. */
  requestBadge: ReactNode;
}) {
  return <SidebarItemsMenu items={[FRIENDS]} badges={{ [FRIENDS.href]: requestBadge }} />;
}

/** A menu of the sidebar, which marks the item of the current page. */
export function SidebarItemsMenu(props: SidebarItems) {
  return (
    <Suspense fallback={<SidebarMenuItems pathname={null} {...props} />}>
      <CurrentSidebarMenuItems {...props} />
    </Suspense>
  );
}

function CurrentSidebarMenuItems(props: SidebarItems) {
  return <SidebarMenuItems pathname={usePathname()} {...props} />;
}

function SidebarMenuItems({
  pathname,
  items,
  badges,
}: SidebarItems & { pathname: string | null }) {
  return (
    <SidebarMenu className="gap-1">
      {items.map((item) => {
        if (item.soon) {
          return (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton size="lg" aria-disabled>
                <item.icon aria-hidden />
                <span>{item.label}</span>
              </SidebarMenuButton>
              <SidebarMenuBadge className="font-normal text-muted-foreground">
                Sắp có
              </SidebarMenuBadge>
            </SidebarMenuItem>
          );
        }
        const current = pathname !== null && item.matches(pathname);
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              isActive={current}
              size="lg"
              render={
                <Link href={item.href} aria-current={current ? "page" : undefined} />
              }
            >
              <item.icon aria-hidden />
              <span>{item.label}</span>
            </SidebarMenuButton>
            {badges[item.href]}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

/** The Learner's places, as a tab bar fixed to the bottom on phones. */
export function TabBar() {
  return <ItemsTabBar items={ITEMS} />;
}

/** A tab bar of `items`, at most five, which marks the one of the current page. */
export function ItemsTabBar({ items }: { items: NavItem[] }) {
  return (
    <Suspense fallback={<TabBarItems pathname={null} items={items} />}>
      <CurrentTabBarItems items={items} />
    </Suspense>
  );
}

function CurrentTabBarItems({ items }: { items: NavItem[] }) {
  return <TabBarItems pathname={usePathname()} items={items} />;
}

function TabBarItems({ pathname, items }: { pathname: string | null; items: NavItem[] }) {
  return (
    <nav
      aria-label="Điều hướng"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.filter((item) => !item.sidebarOnly).map((item) => {
          if (item.soon) {
            return (
              <li key={item.href}>
                <span
                  aria-disabled
                  className="flex min-h-14 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium text-muted-foreground opacity-50"
                >
                  <item.icon aria-hidden className="size-5" />
                  {item.short}
                  <span className="sr-only"> (sắp có)</span>
                </span>
              </li>
            );
          }
          const current = pathname !== null && item.matches(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium outline-none focus-visible:bg-muted",
                  current ? "text-primary" : "text-muted-foreground",
                )}
              >
                <item.icon aria-hidden className="size-5" />
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
