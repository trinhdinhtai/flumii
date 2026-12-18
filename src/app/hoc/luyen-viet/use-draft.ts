"use client";

import { useEffect, useRef, useState } from "react";
import { saveWritingDraftAction } from "./actions";

/** How long after the last keystroke the Writing is saved. */
const SAVE_AFTER_MS = 800;

export type SaveState = "saved" | "unsaved" | "saving" | "failed";

export const SAVE_LABELS: Record<SaveState, string> = {
  saved: "Đã lưu",
  unsaved: "Chưa lưu",
  saving: "Đang lưu…",
  failed: "Chưa lưu được",
};

/**
 * The Learner's Writing in progress for `promptId`, starting from `draft`:
 * saved a moment after they stop typing, when they hide the tab or leave
 * the page, and when the component using it goes away.
 */
export function useDraft(promptId: string, draft: string) {
  const [text, setTextState] = useState(draft);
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

  function setText(value: string) {
    latest.current = value;
    setTextState(value);
    setState("unsaved");
  }

  return { text, setText, state, error };
}

/**
 * Whether `text` uses the English `word`: a word starting with it, so
 * "visited" uses "visit", or the whole phrase for one of several words.
 * Case is ignored.
 */
export function uses(text: string, word: string): boolean {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return escaped !== "" && new RegExp(`(^|[^\\p{L}])${escaped}`, "iu").test(text);
}
