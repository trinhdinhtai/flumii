"use client";

import { BookOpenText, FileText, GraduationCap, Headphones, PenLine } from "lucide-react";
import { ItemsTabBar, SidebarItemsMenu, type NavItem } from "@/app/learner-nav";

/** The kinds of content an Operator looks after. The tab bar has room for five. */
const ITEMS: NavItem[] = [
  {
    href: "/quan-ly",
    label: "Khoá học",
    short: "Khoá học",
    icon: GraduationCap,
    // A Library Word is reached from the Curated Decks it is in.
    matches: (p) =>
      p === "/quan-ly" || p.startsWith("/quan-ly/khoa-hoc") || p.startsWith("/quan-ly/thu-vien-tu"),
  },
  {
    href: "/quan-ly/bai-doc",
    label: "Bài đọc",
    short: "Bài đọc",
    icon: FileText,
    matches: (p) => p.startsWith("/quan-ly/bai-doc"),
  },
  {
    href: "/quan-ly/luyen-nghe",
    label: "Luyện nghe",
    short: "Luyện nghe",
    icon: Headphones,
    matches: (p) => p.startsWith("/quan-ly/luyen-nghe"),
  },
  {
    href: "/quan-ly/ngu-phap",
    label: "Ngữ pháp",
    short: "Ngữ pháp",
    icon: BookOpenText,
    matches: (p) => p.startsWith("/quan-ly/ngu-phap"),
  },
  {
    href: "/quan-ly/de-viet",
    label: "Đề viết",
    short: "Đề viết",
    icon: PenLine,
    matches: (p) => p.startsWith("/quan-ly/de-viet"),
  },
];

/** The kinds of content, as the menu of the desktop sidebar. */
export function OperatorSidebarNav() {
  return <SidebarItemsMenu items={ITEMS} badges={{}} />;
}

/** The kinds of content, as a tab bar fixed to the bottom on phones. */
export function OperatorTabBar() {
  return <ItemsTabBar items={ITEMS} />;
}
