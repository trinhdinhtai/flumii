import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LINK_CARD } from "../link-card";

/** The way on from a Grammar Lesson to its exercises, the whole card a link: what it does, and `children` about it. */
export function ExerciseCard({
  href,
  icon: Icon,
  title,
  children,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(LINK_CARD, "hover:ring-primary/50")}>
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-lg leading-snug font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground text-pretty tabular-nums">{children}</span>
      </span>
    </Link>
  );
}
