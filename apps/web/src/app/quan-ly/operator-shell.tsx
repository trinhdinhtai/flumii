import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { BreadcrumbSkeleton, PageBar, PageTrail, type Crumb } from "@/app/(khung)/@thanh/page-trail";
import { SidebarToggle } from "@/app/learner-sidebar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * An Operator page inside the frame of layout.tsx: the bar with the sidebar
 * button and where the page sits, then the page. A trail that names
 * something from the database is a promise, and streams in. Pages without a
 * trail yet pass `back`, a link up.
 */
export function OperatorShell({
  trail = [],
  back,
  children,
}: {
  trail?: Crumb[] | Promise<Crumb[]>;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  // A trail of one step only repeats the heading; phones do without it.
  const top = Array.isArray(trail) && trail.length <= 1;
  return (
    <>
      <div
        className={cn(
          "px-4 pt-3 sm:px-6 md:sticky md:top-0 md:z-20 md:block md:bg-background md:px-10 md:pt-0",
          top && "hidden",
        )}
      >
        <div className="flex min-h-9 min-w-0 items-center gap-3 md:border-b md:py-3">
          <SidebarToggle className="hidden md:-ml-2 md:inline-flex" />
          <PageBar>
            <Suspense fallback={<BreadcrumbSkeleton />}>
              <Trail trail={trail} />
            </Suspense>
          </PageBar>
        </div>
      </div>
      <div
        className={cn(
          "flex w-full max-w-[96rem] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:px-10 md:pb-10",
          !top && "max-md:pt-3",
        )}
      >
        {back && (
          <Link
            href={back.href}
            className={buttonVariants({ variant: "ghost", size: "sm", className: "-mb-4 -ml-2 self-start" })}
          >
            <ArrowLeft />
            {back.label}
          </Link>
        )}
        {children}
      </div>
    </>
  );
}

async function Trail({ trail }: { trail: Crumb[] | Promise<Crumb[]> }) {
  return <PageTrail trail={Array.isArray(trail) ? trail : await trail} home={false} />;
}
