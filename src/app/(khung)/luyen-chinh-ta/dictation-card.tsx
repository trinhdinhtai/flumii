import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { Level } from "@/core";

/**
 * A Dictation Collection or a Dictation Lesson as a card that opens it.
 * Without `href`, as a Collection with no lesson yet, it is a flat card
 * with nothing to press.
 */
export function DictationCard({
  href,
  title,
  detail,
  badge,
}: {
  href?: string;
  title: string;
  /** How big it is, under the title: each fact apart, by a rule rather than a dot. */
  detail: string[];
  badge?: ReactNode;
}) {
  if (!href) {
    return (
      <div className="flex h-full items-center gap-3 rounded-2xl p-4 ring-1 ring-foreground/10">
        {badge}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold tracking-tight text-muted-foreground">{title}</span>
          <Detail facts={detail} />
        </div>
      </div>
    );
  }
  return (
    <Link
      href={href}
      className="group flex h-full items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {badge}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold tracking-tight">{title}</span>
        <Detail facts={detail} />
      </div>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}

/** Facts on one line, a thin rule between them; read out, a comma. */
function Detail({ facts }: { facts: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground tabular-nums">
      {facts.map((fact, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <>
              <Separator orientation="vertical" className="h-3.5 data-vertical:self-center" />
              <span className="sr-only">, </span>
            </>
          )}
          <span>{fact}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** A Dictation Lesson's level, as the badge of its card. */
export function LevelBadge({ level }: { level: Level }) {
  return (
    <Badge variant="secondary">
      <span className="sr-only">Trình độ </span>
      {level}
    </Badge>
  );
}
