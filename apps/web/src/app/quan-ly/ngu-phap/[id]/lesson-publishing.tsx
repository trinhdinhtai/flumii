"use client";

import { useState, useTransition } from "react";
import { AudioLines, Eye, EyeOff, Send } from "lucide-react";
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
import {
  generateGrammarAudioAction,
  hideGrammarLessonAction,
  publishGrammarLessonAction,
  type AudioState,
} from "../actions";

/** Makes every audio file the saved draft is missing, then says how it went. */
export function GenerateGrammarAudioButton({
  lessonId,
  saved,
  missing,
}: {
  lessonId: string;
  /** How many saved examples have English to say. */
  saved: number;
  missing: number;
}) {
  const [state, setState] = useState<AudioState | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={pending || saved === 0 || missing === 0}
          onClick={() => startTransition(async () => setState(await generateGrammarAudioAction(lessonId)))}
        >
          <AudioLines />
          {pending ? "Đang tạo audio…" : "Tạo audio còn thiếu"}
        </Button>
        <p className="text-sm text-muted-foreground">
          {saved === 0
            ? "Chưa có câu ví dụ nào đã lưu để tạo audio."
            : missing === 0
            ? "Mọi câu ví dụ đã lưu đều có đủ audio giọng Anh và giọng Mỹ."
            : `Còn thiếu ${missing} file audio. Audio được tạo cho câu đã lưu.`}
        </p>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state && !state.error && (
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
      )}
    </div>
  );
}

/**
 * Publishes the saved draft, or a hidden lesson again, or lists everything
 * that still stops it.
 */
export function PublishGrammarLessonButton({ lessonId, again = false }: { lessonId: string; again?: boolean }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={pending}
        className="self-start"
        onClick={() => startTransition(async () => setReasons((await publishGrammarLessonAction(lessonId)).reasons))}
      >
        {again ? (
          <>
            <Eye />
            Hiện lại bài
          </>
        ) : (
          <>
            <Send />
            Đăng bài
          </>
        )}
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

/** Hides the published lesson from Learners once the Operator confirms. */
export function HideGrammarLessonButton({ lessonId }: { lessonId: string }) {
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
            Người học sẽ không thấy và không mở được bài cho tới khi bạn hiện lại. Kết quả họ đã làm vẫn được giữ.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
          <Button
            disabled={pending}
            onClick={() => startTransition(() => hideGrammarLessonAction(lessonId))}
          >
            Ẩn bài
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
