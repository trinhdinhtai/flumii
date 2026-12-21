"use client";

import { useRef, useState, type RefObject } from "react";
import { NotebookPen } from "lucide-react";
import { KeyHint } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DictationLineToStudy } from "@flumii/core";
import { LINE_NOTE_MAX_LENGTH } from "@flumii/core/dictation-note-limit";
import { cn } from "@/lib/utils";
import { saveLineNoteAction } from "../../actions";

const NOT_SAVED = "Chưa lưu được ghi chú. Hãy kiểm tra kết nối mạng rồi thử lại.";

/**
 * The Learner's Line Notes on a lesson, by line position: shown at once
 * when saved. A note not saved stays in its box, with why, to save again.
 */
export function useLineNotes(lessonId: string, lines: DictationLineToStudy[]) {
  const [notes, setNotes] = useState<Record<number, string>>(() =>
    Object.fromEntries(lines.map(({ position, note }) => [position, note])),
  );
  return {
    notes,
    /** Keeps `text` as the note on the line at `position`; the error, or null once saved. */
    async save(position: number, text: string): Promise<string | null> {
      const saved = await saveLineNoteAction({ lessonId, position }, text).catch(() => null);
      if (!saved) return NOT_SAVED;
      if (!saved.ok) return saved.error;
      setNotes((before) => ({ ...before, [position]: text.trim() }));
      return null;
    },
  };
}

/**
 * The Learner's note on the line, under it, written in a popover: pressing
 * the note opens it to change, or a button opens it to add one. Closed
 * without saving, what was written stays there for when it opens again;
 * Huỷ puts it back as saved.
 */
export function LineNote({
  note,
  onSave,
  answer,
}: {
  note: string;
  onSave: (text: string) => Promise<string | null>;
  /** Where focus goes back to, so the keys work on the line again. */
  answer: RefObject<HTMLTextAreaElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(note);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  function cancel() {
    setText(note);
    setError(null);
    setOpen(false);
  }

  async function save() {
    if (saving) return;
    if (text.trim() === note) return setOpen(false);
    setSaving(true);
    const problem = await onSave(text);
    setSaving(false);
    setError(problem);
    if (problem) return;
    setText(text.trim());
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {note ? (
        <PopoverTrigger
          aria-label={`Sửa ghi chú: ${note}`}
          className={cn(
            "flex w-full max-w-xl cursor-pointer items-start gap-2 rounded-xl bg-muted/60 px-3 py-2 text-left text-sm transition-colors",
            "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:bg-muted",
          )}
        >
          <NotebookPen aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{note}</span>
        </PopoverTrigger>
      ) : (
        <PopoverTrigger
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-muted-foreground data-popup-open:bg-muted")}
        >
          <NotebookPen data-icon="inline-start" aria-hidden />
          Thêm ghi chú
        </PopoverTrigger>
      )}
      <PopoverContent
        initialFocus={box}
        finalFocus={answer}
        // Esc closes the note only: the popover is gone before the lesson
        // would see the key came from it, and ask to leave.
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          setOpen(false);
        }}
        className="w-[min(24rem,calc(100vw-2rem))] gap-3 p-4"
      >
        <PopoverTitle className="text-sm font-semibold">
          <Label htmlFor="ghi-chu-cau">Ghi chú của câu</Label>
        </PopoverTitle>
        <Textarea
          ref={box}
          id="ghi-chu-cau"
          rows={4}
          maxLength={LINE_NOTE_MAX_LENGTH}
          placeholder="Ví dụ: từ hay nghe nhầm, cách nối âm…"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            // Ctrl or ⌘ with Enter saves; Enter alone is a new line.
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void save();
            }
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "ghi-chu-loi" : undefined}
          className="max-h-60 text-base"
        />
        {error && (
          <p id="ghi-chu-loi" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground tabular-nums">
            {text.length}/{LINE_NOTE_MAX_LENGTH}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={cancel}>
              Huỷ
            </Button>
            <Button size="sm" disabled={saving} onClick={save}>
              {saving ? "Đang lưu…" : "Lưu"}
              <KeyHint>Ctrl + Enter</KeyHint>
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
