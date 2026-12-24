import Link from "next/link";
import { ChevronDown, ExternalLink, Puzzle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { GrammarHighlightToStudy } from "@flumii/core";
import { keepFocus } from "./keep-focus";

/**
 * Scrolls an explanation just opened clear of the buttons that stay at the
 * bottom of the screen, which on a phone would cover it under a long line.
 */
function scrollIntoSight(opened: HTMLElement | null) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  opened?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
}

/**
 * The Grammar Highlights of a finished line, in one card with a row for
 * each: the name of its Grammar Point, which opens under it the words of the
 * line that use it and why, with a link to the Grammar Lesson that teaches
 * it, if any, in a new tab so the Learner keeps their place. The line itself
 * is not marked: grammar is an extra beside the listening. Pressed, a row or
 * a link leaves the focus in the box, so Enter still goes on.
 */
export function GrammarHighlights({ grammar }: { grammar: GrammarHighlightToStudy[] }) {
  if (grammar.length === 0) return null;
  return (
    <div className="w-full max-w-md divide-y rounded-xl bg-card text-left ring-1 ring-foreground/10">
      {grammar.map(({ name, phrases, explanation, lessonSlug }, i) => (
        <Collapsible key={i}>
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
              {lessonSlug && (
                <Link
                  href={`/ngu-phap/${lessonSlug}`}
                  target="_blank"
                  // As tall as the row for a finger, its words in line with those above.
                  className={buttonVariants({ variant: "link", className: "h-11 self-start px-0" })}
                  onMouseDown={keepFocus}
                >
                  Học bài này
                  <span className="sr-only">: {name}, mở ở tab mới</span>
                  <ExternalLink aria-hidden />
                </Link>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}
