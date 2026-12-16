"use client";

import { useState, useTransition } from "react";
import { AudioLines, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateGrammarAudioAction, publishGrammarLessonAction, type AudioState } from "../actions";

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

/** Publishes the saved draft, or lists everything that still stops it. */
export function PublishGrammarLessonButton({ lessonId }: { lessonId: string }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={pending}
        className="self-start"
        onClick={() => startTransition(async () => setReasons((await publishGrammarLessonAction(lessonId)).reasons))}
      >
        <Send />
        Đăng bài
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
