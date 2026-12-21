import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Headphones } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { Level } from "@flumii/core";
import type { CardFact } from "./labels";

/**
 * A Dictation Collection or a Dictation Lesson as a card that opens it.
 * Without `href`, as a Collection with no lesson yet, it is a flat card
 * with nothing to press.
 */
export function DictationCard({
  href,
  title,
  description,
  detail,
  badge,
  listens,
}: {
  href?: string;
  title: string;
  /** What a lesson is about, cut to three lines. */
  description?: string | null;
  /** How big it is, under the title, or at the foot of a card with a description: each fact apart, by a rule rather than a dot. */
  detail: CardFact[];
  /** Its level, at the start of the line above the title. */
  badge?: ReactNode;
  /** How often all Learners have listened to it, at the end of the line above the title. */
  listens?: number;
}) {
  if (!href) {
    return (
      <div className="flex h-full items-center gap-3 rounded-2xl p-4 ring-1 ring-foreground/10">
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
      className="group flex h-full flex-col justify-center gap-2 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {(badge || listens !== undefined) && (
        <div className="flex items-center justify-between gap-3">
          {badge}
          {listens !== undefined && <Listens count={listens} />}
        </div>
      )}
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold tracking-tight">{title}</span>
          {description && <span className="line-clamp-3 text-sm text-muted-foreground">{description}</span>}
          {!description && <Detail facts={detail} />}
        </div>
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      </div>
      {description && (
        <div className="mt-auto border-t pt-2.5">
          <Detail facts={detail} />
        </div>
      )}
    </Link>
  );
}

/** How often a Dictation Lesson has been listened to: headphones and the number, read out in words. */
function Listens({ count }: { count: number }) {
  return (
    <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
      <Headphones aria-hidden className="size-3" />
      {count.toLocaleString("vi-VN")}
      <span className="sr-only"> lượt nghe</span>
    </span>
  );
}

/** Facts on one line, a thin rule between them; read out, a comma. */
function Detail({ facts }: { facts: CardFact[] }) {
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
          {typeof fact === "string" ? <span>{fact}</span> : <IconFact {...fact} />}
        </Fragment>
      ))}
    </div>
  );
}

function IconFact({ icon: Icon, text, spoken }: Exclude<CardFact, string>) {
  return (
    <span className="flex items-center gap-1">
      <Icon aria-hidden className="size-3.5" />
      <span aria-hidden>{text}</span>
      <span className="sr-only">{spoken}</span>
    </span>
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
