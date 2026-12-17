"use client";

import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { countWords, MAX_WRITING_LENGTH } from "@/core";
import { saveWritingDraftAction } from "../actions";

/** How long after the last keystroke the Writing is saved. */
const SAVE_AFTER_MS = 800;

type SaveState = "saved" | "unsaved" | "saving" | "failed";

/**
 * The Learner's Writing in progress: counts the words as they type and
 * keeps the text a moment after they stop, and when they leave.
 */
export function WritingEditor({
  promptId,
  draft,
  minWords,
  maxWords,
}: {
  promptId: string;
  draft: string;
  minWords: number;
  maxWords: number;
}) {
  const [text, setText] = useState(draft);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  /** The latest text, and the last one kept, for saving outside a render. */
  const latest = useRef(draft);
  const kept = useRef(draft);

  async function save() {
    const saving = latest.current;
    if (saving === kept.current) return;
    setState("saving");
    try {
      const result = await saveWritingDraftAction(promptId, saving);
      if (result.error) {
        setError(result.error);
        setState("failed");
        return;
      }
      kept.current = saving;
      setError(null);
      setState(latest.current === saving ? "saved" : "unsaved");
    } catch {
      setError("Chưa lưu được bài. Kiểm tra kết nối rồi viết tiếp, bài sẽ được lưu lại.");
      setState("failed");
    }
  }
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    if (text === kept.current) return;
    const timer = window.setTimeout(() => void saveRef.current(), SAVE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  // Leaving the page or hiding the tab keeps what was typed since the last save.
  useEffect(() => {
    const flush = () => void saveRef.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const words = countWords(text);

  return (
    <section className="flex flex-col gap-2">
      <Label htmlFor="writing" className="text-base font-semibold">
        Bài viết của bạn
      </Label>
      <Textarea
        id="writing"
        lang="en"
        value={text}
        maxLength={MAX_WRITING_LENGTH}
        onChange={(event) => {
          latest.current = event.target.value;
          setText(event.target.value);
          setState("unsaved");
        }}
        placeholder="Viết bài bằng tiếng Anh ở đây…"
        autoCapitalize="sentences"
        spellCheck={false}
        className="min-h-64 text-base leading-relaxed sm:min-h-80"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <p aria-live="polite" className="text-muted-foreground tabular-nums">
          <span className={words >= minWords && words <= maxWords ? "font-medium text-primary" : undefined}>
            {words} từ
          </span>{" "}
          / gợi ý {minWords}–{maxWords} từ
        </p>
        <p aria-live="polite" className="text-muted-foreground">
          {SAVE_LABELS[state]}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

const SAVE_LABELS: Record<SaveState, string> = {
  saved: "Đã lưu",
  unsaved: "Chưa lưu",
  saving: "Đang lưu…",
  failed: "Chưa lưu được",
};
