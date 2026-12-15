"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { PartyPopper } from "lucide-react";
import { Message, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { XpEarned } from "@/components/xp-earned";
import type { DictationLineState, OpenedDictationLesson } from "@/core";
import { typedLineCount } from "./use-dictation-run";

/** How a completed Dictation Run went, and what to do next. */
export function DictationResult({
  lesson,
  outcomes,
  completions,
  xp,
  celebrate,
  settled,
  notice,
  onRedo,
  onRedoSeen,
}: {
  lesson: OpenedDictationLesson;
  outcomes: DictationLineState[];
  completions: number;
  /** The lá completing the run earned: 0 until its last line is saved, and when it was completed before this visit. */
  xp: number;
  /** Whether the run was completed just now. */
  celebrate: boolean;
  /** Whether the run is all saved: until then the Learner stays, to see it if that fails. */
  settled: boolean;
  notice: ReactNode;
  onRedo: () => void;
  onRedoSeen: () => void;
}) {
  const { collection, nextLessonId } = lesson;
  const listHref = `/luyen-chinh-ta/${collection.slug}`;
  const nextLabel = nextLessonId ? "Bài tiếp theo" : "Chọn bài khác";
  const typedRight = outcomes.filter((outcome) => outcome === "typed-right").length;
  const typedLines = typedLineCount(outcomes);

  // The line that had the focus is gone: from here a keyboard goes on to the
  // buttons, and a screen reader reads the result.
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);

  return (
    <>
      <SessionHeader
        backHref={listHref}
        exitLabel="Thoát bài chính tả"
        // As while the lesson was done: a song goes by its artist too.
        deckName={lesson.song ? `${lesson.title} · ${lesson.song.artist}` : lesson.title}
        modeName={collection.name}
      />
      {notice}
      <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
        <Message
          icon={<PartyPopper />}
          title="Xong bài chính tả!"
          description={`${typedRight}/${typedLines} câu tự gõ đúng`}
          celebrate={celebrate}
        >
          <XpEarned xp={xp} />
          {completions > 1 && (
            <p className="text-sm text-muted-foreground">Bạn đã hoàn thành bài này {completions} lần.</p>
          )}
          <div className="flex w-full max-w-xs flex-col gap-2">
            {settled ? (
              <Link
                href={nextLessonId ? `${listHref}/${nextLessonId}` : listHref}
                className={buttonVariants({ size: "lg", className: "h-11 px-6" })}
              >
                {nextLabel}
              </Link>
            ) : (
              <Button size="lg" className="h-11 px-6" disabled>
                {nextLabel}
              </Button>
            )}
            {typedRight < typedLines && (
              <Button variant="outline" size="lg" className="h-11 px-6" onClick={onRedoSeen}>
                Làm lại câu đã xem đáp án
              </Button>
            )}
            <Button variant="outline" size="lg" className="h-11 px-6" disabled={!settled} onClick={onRedo}>
              Làm lại cả bài
            </Button>
          </div>
        </Message>
      </div>
    </>
  );
}
