"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Square, TriangleAlert } from "lucide-react";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DictationLineToStudy } from "@/core";
import { cn } from "@/lib/utils";
import { setDictationSetting, useDictationSetting } from "./dictation-settings";

/** The line being played, and whether the ones after it follow. */
type Playing = { index: number; through: boolean };

/**
 * Every line of a Dictation Lesson, to hear one by one or one after another.
 * A line not finished shows only its number and speaker, so listening here
 * gives no answer away; a finished one shows its words and translation.
 */
export function WholeLesson({
  lines,
  finished,
}: {
  lines: DictationLineToStudy[];
  /** The lines that show in full. */
  finished: ReadonlySet<number>;
}) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  /** The line whose audio would not load, to try again as it was played. */
  const [failed, setFailed] = useState<Playing | null>(null);
  const repeat = useDictationSetting("repeat-lesson");
  const follow = useDictationSetting("follow-line");
  // One player for every line: a phone lets it go on to the next once a tap has played it.
  const player = useRef<HTMLAudioElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  function play(next: Playing) {
    const audio = player.current;
    if (!audio) return;
    audio.src = lines[next.index].audio ?? "";
    setPlaying(next);
    setFailed(null);
    audio.play().catch((error: unknown) => {
      // Any other reason, such as another line taking over, is no fault of the file.
      if (error instanceof DOMException && error.name === "NotSupportedError") fail(next);
    });
  }

  function fail(at: Playing) {
    setPlaying(null);
    setFailed(at);
  }

  function stop() {
    player.current?.pause();
    setPlaying(null);
  }

  /** Goes on to the next line when the whole lesson is playing, from the first again with Lặp lại. */
  function onEnded() {
    if (!playing?.through) return stop();
    const next = playing.index + 1;
    if (next < lines.length) play({ index: next, through: true });
    else if (repeat) play({ index: 0, through: true });
    else stop();
  }

  /**
   * Paused by the phone or a media key, nothing plays any more. A pause left
   * behind by the next line taking over finds it playing again.
   */
  function onPause() {
    const audio = player.current;
    if (audio?.paused && !audio.ended) setPlaying(null);
  }

  // The line being played, kept in sight.
  const index = playing?.index;
  useEffect(() => {
    if (index === undefined || !follow) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    items.current[index]?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [index, follow]);

  // Back on Từng câu, or out of the lesson, nothing goes on playing here.
  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, []);

  const playingAll = playing?.through ?? false;
  return (
    <div className="flex flex-col gap-3">
      <audio
        ref={player}
        preload="none"
        onEnded={onEnded}
        onPause={onPause}
        onError={() => playing && fail(playing)}
      />

      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-x-4 gap-y-2 bg-background/95 px-1 py-2 backdrop-blur-sm">
        <Button size="lg" className="h-11 px-5" onClick={() => (playingAll ? stop() : play({ index: 0, through: true }))}>
          {playingAll ? <Square aria-hidden /> : <Play aria-hidden />}
          {playingAll ? "Dừng" : "Nghe cả bài"}
        </Button>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Label className="min-h-11 gap-2 font-normal text-muted-foreground">
            <Switch checked={repeat} onCheckedChange={(on) => setDictationSetting("repeat-lesson", on)} />
            Lặp lại
          </Label>
          <Label className="min-h-11 gap-2 font-normal text-muted-foreground">
            <Switch checked={follow} onCheckedChange={(on) => setDictationSetting("follow-line", on)} />
            Tự cuộn
          </Label>
        </div>
      </div>

      {failed && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            Không tải được âm thanh của câu {failed.index + 1}. Hãy kiểm tra kết nối mạng rồi thử lại.
          </AlertDescription>
          <AlertAction className="top-1/2 -translate-y-1/2">
            <Button variant="outline" size="sm" onClick={() => play(failed)}>
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      )}

      <ol aria-label="Các câu trong bài" className="flex flex-col gap-2">
        {lines.map((line, i) => {
          const current = playing?.index === i;
          const shown = finished.has(i);
          return (
            <li
              key={line.position}
              ref={(item) => {
                items.current[i] = item;
              }}
              aria-current={current ? "true" : undefined}
              className={cn(
                "flex scroll-my-20 items-start gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 transition-colors duration-200",
                current && "bg-primary/10 ring-primary/40 dark:bg-primary/10",
              )}
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant={current ? "default" : "outline"}
                      className="size-11 shrink-0 rounded-full"
                      aria-label={current ? `Dừng câu ${i + 1}` : `Nghe câu ${i + 1}`}
                      onClick={() => (current ? stop() : play({ index: i, through: false }))}
                    />
                  }
                >
                  {current ? <Square aria-hidden /> : <Play aria-hidden />}
                </TooltipTrigger>
                <TooltipContent>{current ? "Dừng" : "Nghe câu này"}</TooltipContent>
              </Tooltip>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
                <p className="text-sm text-muted-foreground">
                  <span className="tabular-nums">Câu {i + 1}</span> ·{" "}
                  <span lang="en" className="font-medium text-foreground">
                    {line.speaker}
                  </span>
                </p>
                {shown ? (
                  <>
                    <p lang="en" className="text-base font-medium text-pretty">
                      {line.english}
                    </p>
                    <p className="text-sm text-muted-foreground text-pretty">{line.vietnamese}</p>
                  </>
                ) : (
                  <p className="sr-only">Chưa làm, chữ của câu được ẩn</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
