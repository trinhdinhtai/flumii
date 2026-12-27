"use client";

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { Minus, Play, Plus, RotateCcw, Save, Square } from "lucide-react";
import { FadeScrollArea } from "@/components/fade-scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inside, isComposing, KeyHint } from "@/components/lesson";
import { songLineClips, songStartProblems, type DictationLine, type SongLineClip } from "@flumii/core";
import { saveSongStartsAction } from "../../actions";
import { IconButton } from "../../icon-button";
import { formatStart, parseStart } from "./song-start-text";
import { useYoutubePlayer } from "@/components/youtube-player";

/** How far one press of − or + moves a start. */
const NUDGE_MS = 100;

/**
 * The video of a draft Song Lesson with the tool to mark when each line
 * starts: the Operator plays the song and presses Space (or the button)
 * as each line begins. Marks can start again from any line, move by
 * 0,1 giây, and each line's clip can be heard alone. A line ends where
 * the next one starts, and the last one at the end of the video.
 */
export function SongTiming({
  lessonId,
  videoId,
  title,
  lines,
}: {
  lessonId: string;
  videoId: string;
  title: string;
  lines: Pick<DictationLine, "position" | "english" | "startMs">[];
}) {
  const holder = useRef<HTMLDivElement>(null);
  const { player, failed } = useYoutubePlayer(holder, videoId, `Video bài hát: ${title}`);
  /** The line the next press marks, while marking. */
  const [next, setNextState] = useState<number | null>(null);
  // Read by a press before React renders again, so two quick presses mark two lines.
  const nextRef = useRef<number | null>(null);
  function setNext(line: number | null) {
    nextRef.current = line;
    setNextState(line);
  }
  const [dirty, setDirty] = useState(false);
  const saved = lines.map((line) => line.startMs);
  const [starts, setStarts] = useState(saved);
  // Saved marks change when the Operator saves, or moves or removes a
  // line: the marks shown follow them, and the video keeps playing.
  const [savedKey, setSavedKey] = useState(saved.join());
  if (savedKey !== saved.join()) {
    setSavedKey(saved.join());
    setStarts(saved);
    setDirty(false);
    // Marking stops: the ref is read only while marking, and set again when it starts.
    setNextState(null);
  }
  /** The line being heard alone. */
  const [hearing, setHearing] = useState<number | null>(null);
  const [videoLengthMs, setVideoLengthMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    // The length is known once the video's details have loaded.
    if (!player) return;
    const timer = setInterval(() => {
      const seconds = player.getDuration();
      if (seconds > 0) {
        setVideoLengthMs(Math.round(seconds * 1000));
        clearInterval(timer);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [player]);

  const clips = songLineClips(starts, videoLengthMs);
  const clip = hearing === null ? null : clips[hearing];
  const clipStartMs = clip?.startMs;
  const clipEndMs = clip?.endMs;
  useEffect(() => {
    // A line heard alone stops where its clip ends, as it is now. Seeking
    // takes a moment: the time counts only once it is inside the clip.
    if (!player || clipStartMs === undefined || clipEndMs === undefined) return;
    let arrived = false;
    const timer = setInterval(() => {
      const now = player.getCurrentTime() * 1000;
      if (!arrived) {
        arrived = now >= clipStartMs - 50 && now < clipEndMs;
        return;
      }
      if (now >= clipEndMs) {
        player.pauseVideo();
        setHearing(null);
      }
    }, 50);
    return () => clearInterval(timer);
  }, [player, clipStartMs, clipEndMs]);

  function change(update: (starts: (number | null)[]) => (number | null)[]) {
    setStarts(update);
    setDirty(true);
    setError(null);
  }

  function mark() {
    const line = nextRef.current;
    if (!player || line === null) return;
    const now = Math.round(player.getCurrentTime() * 1000);
    change((current) => current.map((start, i) => (i === line ? now : start)));
    setNext(line + 1 < lines.length ? line + 1 : null);
  }

  const onSpace = useEffectEvent(mark);
  const marking = next !== null;
  useEffect(() => {
    if (!marking) return;
    function onKey(event: KeyboardEvent) {
      if (event.code !== "Space" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isComposing(event) || inside(event, "input, textarea, [contenteditable=true], [role=dialog], [role=alertdialog]")) {
        return;
      }
      event.preventDefault();
      onSpace();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [marking]);

  /** Starts marking again at line `from`: its mark and every later one are cleared. */
  function markFrom(from: number) {
    if (!player) return;
    // Played from the line before, so the Operator hears the line coming.
    const lead = from > 0 ? (starts[from - 1] ?? 0) : 0;
    change((current) => current.map((start, i) => (i >= from ? null : start)));
    setHearing(null);
    setNext(from);
    player.seekTo(lead / 1000, true);
    player.playVideo();
  }

  function stopMarking() {
    setNext(null);
    player?.pauseVideo();
  }

  /** Lines whose typed start cannot be read. */
  const [unreadable, setUnreadable] = useState<ReadonlySet<number>>(new Set());

  /** Sets the start of `position` to what the Operator typed, or says it cannot be read. */
  function type(position: number, text: string) {
    const startMs = parseStart(text);
    setUnreadable((current) => {
      const next = new Set(current);
      if (startMs === undefined) next.add(position);
      else next.delete(position);
      return next;
    });
    if (startMs === undefined || startMs === starts[position]) return;
    change((current) => current.map((start, i) => (i === position ? startMs : start)));
  }

  function nudge(position: number, by: number) {
    change((current) => current.map((start, i) => (i === position && start !== null ? Math.max(0, start + by) : start)));
  }

  function hear(position: number, lineClip: SongLineClip) {
    if (!player) return;
    setNext(null);
    setHearing(position);
    player.seekTo(lineClip.startMs / 1000, true);
    player.playVideo();
  }

  function save() {
    startTransition(async () => {
      const result = await saveSongStartsAction(lessonId, starts);
      setError(result.error);
      if (!result.error) setDirty(false);
    });
  }

  const outOfOrder = new Set(
    songStartProblems(starts)
      .filter((problem) => problem.kind === "not-after-previous")
      .map((problem) => problem.position),
  );
  const marked = starts.filter((start) => start !== null).length;

  return (
    <section className="flex flex-col gap-4" aria-label="Đánh dấu mốc theo nhạc">
      <div className="aspect-video overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10 [&_iframe]:size-full">
        {/* YouTube's player goes here. */}
        <div ref={holder} className="size-full" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {marking ? (
          <>
            <Button onClick={mark} disabled={!player}>
              Đánh dấu dòng {next + 1}
              <KeyHint>Space</KeyHint>
            </Button>
            <Button variant="outline" onClick={stopMarking}>
              <Square />
              Dừng
            </Button>
          </>
        ) : (
          <Button onClick={() => markFrom(Math.max(0, starts.indexOf(null)))} disabled={!player}>
            <Play />
            {marked === 0 ? "Bấm theo nhạc" : marked === lines.length ? "Bấm lại từ đầu" : "Bấm tiếp theo nhạc"}
          </Button>
        )}
        <Button variant="outline" onClick={save} disabled={pending || !dirty || marking}>
          <Save />
          {pending ? "Đang lưu…" : "Lưu mốc"}
        </Button>
        <p className="text-sm text-muted-foreground">
          Đã có mốc {marked}/{lines.length} dòng{dirty && ", chưa lưu"}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Video chạy, bấm Space đúng lúc mỗi dòng bắt đầu hát. Đừng bấm vào video khi đang đánh dấu, vì khi đó phím Space
        dừng video thay vì ghi mốc.
      </p>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Chưa tải được trình phát YouTube nên chưa bấm theo nhạc được. Hãy tải lại trang.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <FadeScrollArea className="max-h-[50vh] rounded-xl bg-card ring-1 ring-foreground/10">
        <ol className="flex flex-col">
          {lines.map((line, i) => {
            const start = starts[i];
            const lineClip = clips[i];
            const n = i + 1;
            return (
              <li
                key={line.position}
                aria-current={next === i ? "step" : undefined}
                className="flex flex-col gap-1 border-b px-3 py-2 last:border-b-0 aria-[current=step]:bg-muted"
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 shrink-0 text-xs text-muted-foreground tabular-nums">{n}</span>
                  <span lang="en" className="min-w-0 flex-1 truncate text-sm">
                    {line.english}
                  </span>
                  <StartInput
                    // A new start from a press, a nudge or a save shows afresh.
                    key={start ?? "none"}
                    line={n}
                    start={start}
                    invalid={unreadable.has(i)}
                    onType={(text) => type(i, text)}
                  />
                  <IconButton
                    hint="Lùi 0,1 giây"
                    label={`Lùi mốc dòng ${n} 0,1 giây`}
                    disabled={start === null || start === 0}
                    onClick={() => nudge(i, -NUDGE_MS)}
                  >
                    <Minus aria-hidden />
                  </IconButton>
                  <IconButton
                    hint="Thêm 0,1 giây"
                    label={`Thêm 0,1 giây cho mốc dòng ${n}`}
                    disabled={start === null}
                    onClick={() => nudge(i, NUDGE_MS)}
                  >
                    <Plus aria-hidden />
                  </IconButton>
                  <IconButton
                    hint={hearing === i ? "Đang phát" : "Nghe thử dòng này"}
                    label={`Nghe thử dòng ${n}`}
                    disabled={!player || !lineClip}
                    onClick={() => lineClip && hear(i, lineClip)}
                  >
                    <Play aria-hidden />
                  </IconButton>
                  <IconButton
                    hint="Bấm lại từ dòng này"
                    label={`Bấm lại theo nhạc từ dòng ${n}`}
                    disabled={!player}
                    onClick={() => markFrom(i)}
                  >
                    <RotateCcw aria-hidden />
                  </IconButton>
                </div>
                {unreadable.has(i) && (
                  <p className="pl-8 text-xs text-destructive">
                    Không đọc được mốc. Hãy gõ phút:giây, ví dụ 1:24,2, hoặc để trống để xoá mốc.
                  </p>
                )}
                {outOfOrder.has(i) && (
                  <p className="pl-8 text-xs text-destructive">Mốc không sau mốc của dòng trước. Mốc phải tăng dần.</p>
                )}
              </li>
            );
          })}
        </ol>
      </FadeScrollArea>
    </section>
  );
}

/**
 * The start of a line, typed by hand as "1:24,2", "84,2" or "84.2" and
 * kept on Enter or on leaving the box; a blank box clears it.
 */
function StartInput({
  line,
  start,
  invalid,
  onType,
}: {
  line: number;
  start: number | null;
  /** Whether what was typed last could not be read. */
  invalid: boolean;
  onType: (text: string) => void;
}) {
  const [text, setText] = useState(start === null ? "" : formatStart(start));
  return (
    <Input
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => onType(text)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      inputMode="decimal"
      placeholder="—"
      aria-label={`Mốc dòng ${line}, phút:giây, ví dụ 1:24,2`}
      aria-invalid={invalid || undefined}
      className="h-7 w-20 shrink-0 text-right tabular-nums"
    />
  );
}
