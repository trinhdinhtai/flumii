import Link from "next/link";
import { ChevronDown, ExternalLink, ListChecks, Puzzle } from "lucide-react";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { GrammarHighlightToStudy } from "@flumii/core";
import { cn } from "@/lib/utils";
import { keepFocus } from "./keep-focus";

/**
 * Scrolls an explanation just opened clear of the buttons that stay at the
 * bottom of the screen, which on a phone would cover it under a long line.
 */
function scrollIntoSight(opened: HTMLElement | null) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  opened?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
}

/** A link out of an explanation, about the Grammar Point `name`, in a new tab. As tall as the row, for a finger. */
function LinkOut({ href, name, className, children }: { href: string; name: string; className: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" className={className} onMouseDown={keepFocus}>
      {children}
      <span className="sr-only">: {name}, mở ở tab mới</span>
    </Link>
  );
}

/**
 * The Grammar Highlights of a finished line, in one card with a row for each:
 * the name of its Grammar Point, which opens under it the words of the line
 * that use it and why, with links to the Grammar Lesson that teaches it, if
 * any, and straight to its exercises, if it has some, in a new tab so the
 * Learner keeps their place. The line itself is not marked: grammar is an
 * extra beside the listening. Pressed, a row or a link leaves the focus where
 * it is: in Từng câu that is the box, so Enter still goes on.
 */
export function GrammarHighlights({
  grammar,
  className,
  onOpenChange,
}: {
  grammar: GrammarHighlightToStudy[];
  className?: string;
  /** Called as the explanation at `index` is opened or closed. */
  onOpenChange?: (index: number, open: boolean) => void;
}) {
  if (grammar.length === 0) return null;
  return (
    <div className={cn("w-full max-w-md divide-y rounded-xl bg-card text-left ring-1 ring-foreground/10", className)}>
      {grammar.map(({ name, phrases, explanation, lesson }, i) => (
        <Collapsible key={i} onOpenChange={(open) => onOpenChange?.(i, open)}>
          <CollapsibleTrigger
            render={<Button variant="ghost" />}
            // As wide as the card, and tall enough for a finger; a long name wraps on a phone.
            className="group h-auto min-h-11 w-full justify-start gap-2.5 rounded-xl px-3 py-2.5 text-left whitespace-normal aria-expanded:bg-transparent"
            onMouseDown={keepFocus}
          >
            <Puzzle aria-hidden className="text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="font-normal text-muted-foreground">Ngữ pháp: </span>
              {name}
            </span>
            <ChevronDown
              aria-hidden
              className="text-muted-foreground transition-transform duration-200 ease-out group-aria-expanded:rotate-180 motion-reduce:transition-none"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="text-sm">
            {/* In line with the name: past the padding, the icon and the gap. */}
            <div ref={scrollIntoSight} className="flex scroll-mb-22 flex-col gap-1 pr-3 pb-3 pl-9.5 break-words">
              <p>
                <span className="sr-only">Phần trong câu: </span>
                <span lang="en" className="font-semibold">
                  {phrases.join(" … ")}
                </span>
              </p>
              <p className="leading-relaxed text-pretty">{explanation}</p>
              {lesson && (
                <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                  {lesson.hasExercises && (
                    <LinkOut
                      href={`/ngu-phap/${lesson.slug}/lam-bai`}
                      name={name}
                      className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}
                    >
                      <ListChecks aria-hidden />
                      Làm bài tập
                    </LinkOut>
                  )}
                  <LinkOut
                    href={`/ngu-phap/${lesson.slug}`}
                    name={name}
                    className={buttonVariants({ variant: "link", className: "h-11 px-0" })}
                  >
                    Học bài này
                    <ExternalLink aria-hidden />
                  </LinkOut>
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}
