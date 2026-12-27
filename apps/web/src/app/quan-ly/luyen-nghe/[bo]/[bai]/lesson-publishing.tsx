"use client";

import { useState, useTransition } from "react";
import { AudioLines, EyeOff, Send, Volume2 } from "lucide-react";
import { playAudio } from "@/components/word-audio-button";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import type { DictationLine } from "@flumii/core";
import {
  generateAudioAction,
  hideLessonAction,
  publishLessonAction,
  type AudioState,
} from "../../actions";
import { ACCENT_LABELS, ACCENT_SHORT_LABELS } from "../../labels";

/**
 * Plays a line's audio in each accent it has, so the Operator can check it
 * before publishing, and says which accents it is still missing.
 */
export function LineAudio({ line }: { line: Pick<DictationLine, "position" | "audioUk" | "audioUs"> }) {
  const audio = [
    { accent: "uk", url: line.audioUk },
    { accent: "us", url: line.audioUs },
  ] as const;
  const missing = audio.filter(({ url }) => !url).map(({ accent }) => ACCENT_LABELS[accent]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {audio.map(({ accent, url }) =>
        url ? (
          <Button
            key={accent}
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Nghe câu ${line.position + 1} bằng ${ACCENT_LABELS[accent]}`}
            onClick={() => playAudio(url)}
          >
            <Volume2 aria-hidden />
            {ACCENT_SHORT_LABELS[accent]}
          </Button>
        ) : null,
      )}
      {missing.length > 0 && (
        <span className="text-xs text-muted-foreground">Chưa có audio {missing.join(", ")}</span>
      )}
    </div>
  );
}

/** Makes every audio file the draft is missing, then says how it went. */
export function GenerateAudioButton({ lessonId, missing }: { lessonId: string; missing: number }) {
  const [state, setState] = useState<AudioState | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={pending || missing === 0}
          onClick={() => startTransition(async () => setState(await generateAudioAction(lessonId)))}
        >
          <AudioLines />
          {pending ? "Đang tạo audio…" : "Tạo audio còn thiếu"}
        </Button>
        <p className="text-sm text-muted-foreground">
          {missing === 0 ? "Mọi câu đã có đủ audio giọng Anh và giọng Mỹ." : `Còn thiếu ${missing} file audio.`}
        </p>
      </div>
      {state && <AudioResult state={state} />}
    </div>
  );
}

function AudioResult({ state }: { state: AudioState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.error}
      </p>
    );
  }
  return (
    <div role="status" className="text-sm">
      <p>{state.made > 0 ? `Đã tạo ${state.made} file audio.` : "Không có audio mới nào được tạo."}</p>
      {state.failed.length > 0 && (
        <div className="text-destructive">
          <p className="font-medium">Chưa tạo được, bấm lại để thử lại:</p>
          <ul className="list-disc pl-5">
            {state.failed.map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Publishes the draft or hidden Lesson, or lists everything that still stops it. */
export function PublishLessonButton({ lessonId, again }: { lessonId: string; again: boolean }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={pending}
        className="self-start"
        onClick={() =>
          startTransition(async () => {
            setReasons((await publishLessonAction(lessonId)).reasons);
          })
        }
      >
        <Send />
        {again ? "Đăng lại bài" : "Đăng bài"}
      </Button>
      {reasons.length > 0 && (
        <div role="alert" className="text-sm text-destructive">
          <p className="font-medium">Chưa đăng được:</p>
          <ul className="list-disc pl-5">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Hides the published Lesson from Learners once the Operator confirms. */
export function HideLessonButton({ lessonId }: { lessonId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <ResponsiveDialog alert>
      <ResponsiveDialogTrigger render={<Button variant="outline" className="self-start" />}>
        <EyeOff />
        Ẩn bài
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Ẩn bài này?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Người học sẽ không thấy bài nữa cho tới khi bạn đăng lại.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
          <Button disabled={pending} onClick={() => startTransition(() => hideLessonAction(lessonId))}>
            Ẩn bài
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
