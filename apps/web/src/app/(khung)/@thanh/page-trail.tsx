import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import {
  Bookmark,
  BookOpenText,
  ChartColumn,
  GraduationCap,
  Headphones,
  House,
  Languages,
  Library,
  PenLine,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { MY_LISTS_PATH } from "@/app/tu-vung-labels";

export type Crumb = { label: string; href: string; icon?: LucideIcon };

/** The first step of every trail. */
const HOME: Crumb = { label: "Trang chủ", href: "/", icon: House };
export const DICTATION: Crumb = { label: "Luyện nghe", href: "/luyen-nghe", icon: Headphones };
/** The Grammar Lessons, by level. */
export const GRAMMAR: Crumb = { label: "Ngữ pháp", href: "/ngu-phap", icon: BookOpenText };
export const VOCABULARY: Crumb = { label: "Từ vựng", href: "/tu-vung", icon: Library };
/** The Learner's own Word Lists, under Từ vựng. */
export const MY_LISTS: Crumb = { label: "Sổ tay từ vựng", href: MY_LISTS_PATH, icon: Bookmark };
export const FRIENDS: Crumb = { label: "Bạn bè", href: "/ban-be", icon: Users };
export const TRANSLATION: Crumb = {
  label: "Luyện dịch theo bài",
  href: "/hoc/luyen-dich/theo-bai",
  icon: Languages,
};
export const WRITING: Crumb = { label: "Luyện viết", href: "/hoc/luyen-viet", icon: PenLine };
export const PROGRESS: Crumb = { label: "Tiến độ", href: "/hoc/tien-do", icon: ChartColumn };
export const SETTINGS: Crumb = { label: "Cài đặt", href: "/hoc/cai-dat", icon: Settings };
export function courseCrumb(course: { slug: string; title: string }): Crumb {
  return { label: course.title, href: `/tu-vung/${course.slug}`, icon: GraduationCap };
}

/**
 * What a page with a trail puts in the frame's bar beside the sidebar
 * button. `data-thanh` tells the frame there is a bar to show on phones,
 * which have no button.
 */
export function PageBar({ children }: { children: ReactNode }) {
  return (
    <div data-thanh className="flex min-w-0 items-center gap-3">
      {/* Sets the path off from the button, which phones do not have. */}
      <Separator orientation="vertical" className="hidden h-4 data-vertical:self-center md:block" />
      {children}
    </div>
  );
}

/**
 * Where a page sits: Trang chủ and the other steps above as links, then the
 * page itself. The Operator's pages and a
 * Visitor's are not under Trang chủ: `home={false}`.
 */
export function PageTrail({ trail, home = true }: { trail: Crumb[]; home?: boolean }) {
  return (
    <Breadcrumb aria-label="Đường dẫn" className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {(home ? [HOME, ...trail] : trail).map((crumb, i, all) => {
          const last = i === all.length - 1;
          const content = (
            <>
              {/* The same icons as in the navigation and on the course's heading. */}
              {crumb.icon && <crumb.icon aria-hidden className="size-4 shrink-0" />}
              {/* On phones a step above with an icon is the icon alone, to leave room for the page. */}
              <span className={cn("truncate", crumb.icon && !last && "max-sm:sr-only")}>
                {crumb.label}
              </span>
            </>
          );
          return (
            <Fragment key={crumb.href}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem className="min-w-0">
                {last ? (
                  <BreadcrumbPage className="inline-flex min-w-0 items-center gap-1.5">
                    {content}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    render={<Link href={crumb.href} />}
                    // Padding cancelled by margin: a 24px-plus target (WCAG 2.5.8)
                    // without moving the trail, the icon-only step on phones included.
                    className={cn(
                      "-my-2 inline-flex min-w-0 items-center gap-1.5 rounded-md py-2",
                      crumb.icon && "max-sm:-mx-1 max-sm:px-1"
                    )}
                  >
                    {content}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** The trail while its names load. */
export function BreadcrumbSkeleton() {
  return <Skeleton className="h-5 w-48" />;
}
