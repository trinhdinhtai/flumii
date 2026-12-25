"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { Play, Square, TriangleAlert } from "lucide-react";
import { useNewWord } from "@/app/new-word-context";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Accent, DictationLineToStudy } from "@flumii/core";
import { cn } from "@/lib/utils";
import { setDictationSetting, useDictationSetting } from "./dictation-settings";
import { GrammarHighlights } from "./grammar-highlights";
import { SaidLine } from "./said-line";
import type { LineSound, SongClip } from "./song-clip";

/** The line being played, and whether the ones after it follow. */
type Playing = { index: number; through: boolean };

/**
 * Every line of a Dictation Lesson, to hear one by one or one after another.
 * A line not finished shows only its number and speaker, so listening here
 * gives no answer away; a finished one shows its words, each to press as in
 * Từng câu, its translation and its Grammar Highlights.
 * A song is heard from `song`'s video: Nghe cả bài plays the video on from
 * the first line, marking the line being sung.
 */
export function WholeLesson({
  lines,
  finished,
  song,
  accent,
}: {
  lines: DictationLineToStudy[];
  /** The lines that show in full. */
  finished: ReadonlySet<number>;
  song: SongClip | null;
  /** The accent the Learner chose. */
  accent: Accent;
}) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  /** The line whose audio would not load, to try again as it was played. */
  const [failed, setFailed] = useState<Playing | null>(null);
  /** Whether the browser would not play a song until the Learner touches its video. */
  const [blocked, setBlocked] = useState(false);
  /** How many words show what there is on them: two for a moment, going from one to another. */
  const [lookUps, setLookUps] = useState(0);
  const onLookUp = useCallback((shows: boolean) => setLookUps((count) => count + (shows ? 1 : -1)), []);
  /** The explanations of Grammar Highlights opened since the Learner last pressed play: `<line position>-<index>`. */
  const [reading, setReading] = useState<string[]>([]);
  const { addingWord } = useNewWord();
  const repeat = useDictationSetting("repeat-lesson");
  const follow = useDictationSetting("follow-line");
  // One player for every line: a phone lets it go on to the next once a tap has played it.
  const player = useRef<HTMLAudioElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  /** The line last brought into sight, which the Learner may have scrolled away from since. */
  const scrolledTo = useRef<number | null>(null);

  function play(next: Playing) {
    const sound: LineSound | null = song ?? player.current;
    if (!sound) return;
    const line = lines[next.index];
    if (song && line.clip) {
      // Through the lesson, the song plays on without a break.
      song.clip = next.through ? { startMs: line.clip.startMs, endMs: null } : line.clip;
      if (sound.error) sound.load();
      sound.currentTime = 0;
    } else if (player.current) player.current.src = line.audio ?? "";
    setPlaying(next);
    setFailed(null);
    setBlocked(false);
    sound.play().catch((error: unknown) => {
      if (!(error instanceof DOMException)) return;
      if (error.name === "NotSupportedError") fail(next);
      else if (error.name === "NotAllowedError") {
        setPlaying(null);
        setBlocked(true);
      }
      // Any other reason, such as another line taking over, is no fault of the file.
    });
  }

  /** Plays what the Learner asked for, to be followed even past an explanation they left open. */
  function start(next: Playing) {
    setReading([]);
    play(next);
  }

  function fail(at: Playing) {
    setPlaying(null);
    setFailed(at);
  }

  function stop() {
    (song ?? player.current)?.pause();
    setPlaying(null);
  }

  /** Goes on to the next line when the whole lesson is playing, from the first again with Lặp lại. */
  function onEnded() {
    if (!playing?.through) return stop();
    if (song) return repeat ? play({ index: 0, through: true }) : stop();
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
    const sound = song ?? player.current;
    if (sound?.paused && !sound.ended) setPlaying(null);
  }

  /** Through a song, the line being sung is the last one started. */
  function onTimeUpdate() {
    if (!song?.clip || !playing?.through) return;
    const atMs = song.clip.startMs + song.currentTime * 1000;
    const index = lines.findLastIndex(({ clip }) => clip !== null && clip.startMs <= atMs);
    if (index >= 0 && index !== playing.index) setPlaying({ index, through: true });
  }

  const ended = useEffectEvent(onEnded);
  const paused = useEffectEvent(onPause);
  const timed = useEffectEvent(onTimeUpdate);
  const errored = useEffectEvent(() => playing && fail(playing));
  useEffect(() => {
    const sound = song ?? player.current;
    if (!sound) return;
    const events = { ended, pause: paused, timeupdate: timed, error: errored };
    const listeners = Object.entries(events).map(([event, on]) => [event, () => on()] as const);
    listeners.forEach(([event, listener]) => sound.addEventListener(event, listener));
    return () => listeners.forEach(([event, listener]) => sound.removeEventListener(event, listener));
  }, [song]);

  // The line being played, kept in sight; but a word being looked up or added,
  // or an explanation being read, stays where it is, and a line gone on to
  // meanwhile is caught up with after.
  const index = playing?.index;
  const held = lookUps > 0 || addingWord || reading.length > 0;
  useEffect(() => {
    if (index === undefined || !follow) {
      scrolledTo.current = null;
      return;
    }
    if (held || scrolledTo.current === index) return;
    scrolledTo.current = index;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    items.current[index]?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [index, follow, held]);

  // Back on Từng câu, or out of the lesson, nothing goes on playing here.
  useEffect(() => {
    const sound = song ?? player.current;
    return () => sound?.pause();
  }, [song]);

  const playingAll = playing?.through ?? false;
  return (
    <div className="flex flex-col gap-3">
      {!song && <audio ref={player} preload="none" />}

      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-x-4 gap-y-2 bg-background px-1 py-2">
        <Button size="lg" className="h-11 px-5" onClick={() => (playingAll ? stop() : start({ index: 0, through: true }))}>
          {playingAll ? <Square aria-hidden /> : <Play aria-hidden />}
          {playingAll ? "Dừng" : "Nghe cả bài"}
        </Button>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Label className="min-h-11 gap-2 font-normal text-muted-foreground">
            <Switch checked={repeat} onCheckedChange={(on) => setDictationSetting("repeat-lesson", on)} />
            Lặp lại
          </Label>
          <Label className="min-h-11 gap-2 font-normal text-muted-foreground">
            <Switch
              checked={follow}
              onCheckedChange={(on) => {
                // Asked for again, it goes on past an explanation left open.
                setReading([]);
                setDictationSetting("follow-line", on);
              }}
            />
            Tự cuộn
          </Label>
        </div>
      </div>

      {blocked && (
        <p role="status" className="text-sm text-muted-foreground">
          Trình duyệt chưa cho phát. Hãy chạm vào video một lần rồi nghe lại.
        </p>
      )}

      {failed && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            {song
              ? `Không phát được video của câu ${failed.index + 1}. Hãy thử lại sau ít phút.`
              : `Không tải được âm thanh của câu ${failed.index + 1}. Hãy kiểm tra kết nối mạng rồi thử lại.`}
          </AlertDescription>
          <AlertAction className="top-1/2 -translate-y-1/2">
            <Button variant="outline" size="sm" onClick={() => start(failed)}>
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
                      onClick={() => (current ? stop() : start({ index: i, through: false }))}
                    />
                  }
                >
                  {current ? <Square aria-hidden /> : <Play aria-hidden />}
                </TooltipTrigger>
                <TooltipContent>{current ? "Dừng" : "Nghe câu này"}</TooltipContent>
              </Tooltip>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
                <div className="flex h-5 items-center gap-2 text-sm text-muted-foreground">
                  <span className="tabular-nums">Câu {i + 1}</span>
                  {/* A line of a song has no speaker. */}
                  {line.speaker && (
                    <>
                      <Separator orientation="vertical" className="h-3.5 data-vertical:self-center" />
                      <span className="sr-only">, </span>
                      <span lang="en" className="truncate font-medium text-foreground">
                        {line.speaker}
                      </span>
                    </>
                  )}
                </div>
                {shown ? (
                  <>
                    <SaidLine
                      english={line.english}
                      vietnamese={line.vietnamese}
                      pronunciations={line.pronunciations}
                      accent={accent}
                      oneAccent={song !== null}
                      size="text"
                      onLookUp={onLookUp}
                    />
                    <p className="text-sm text-muted-foreground text-pretty">{line.vietnamese}</p>
                    <GrammarHighlights
                      grammar={line.grammar}
                      className="mt-2"
                      onOpenChange={(at, open) => {
                        const key = `${line.position}-${at}`;
                        setReading((now) => (open ? [...now, key] : now.filter((each) => each !== key)));
                      }}
                    />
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
