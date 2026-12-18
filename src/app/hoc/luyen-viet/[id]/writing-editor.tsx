"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { countWords, MAX_WRITING_LENGTH } from "@/core";
import { cn } from "@/lib/utils";
import { saveWritingDraftAction } from "../actions";
import { WordMeter } from "../word-meter";

/** How long after the last keystroke the Writing is saved. */
const SAVE_AFTER_MS = 800;

type SaveState = "saved" | "unsaved" | "saving" | "failed";

/**
 * Whether `text` uses the English `word`: a word starting with it, so
 * "visited" uses "visit", or the whole phrase for one of several words.
 * Case is ignored.
 */
function uses(text: string, word: string): boolean {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return escaped !== "" && new RegExp(`(^|[^\\p{L}])${escaped}`, "iu").test(text);
}

/**
 * The Learner's Writing in progress: the prompt's ideas and useful words,
 * each word ticked once the Writing uses it; the text, saved a moment
 * after they stop typing and when they leave; and how long it is against
 * the suggested range.
 */
export function WritingEditor({
  promptId,
  draft,
  minWords,
  maxWords,
  ideas,
  usefulWords,
  task,
}: {
  promptId: string;
  draft: string;
  minWords: number;
  maxWords: number;
  ideas: string[];
  usefulWords: string[];
  /** The prompt itself, shown above the hints: beside the text on wide screens, above it on narrow ones. */
  task: ReactNode;
}) {
  /** On phones the hints fold away, to leave the text in sight above the keyboard. */
  const [hintsOpen, setHintsOpen] = useState(false);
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
  const hasHints = ideas.length > 0 || usefulWords.length > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-8">
      {/* On wide screens the prompt and hints stay in sight while a long Writing scrolls. */}
      <div className="flex flex-col gap-6 lg:sticky lg:top-6">
        {task}
        {hasHints && (
          <section aria-labelledby="goi-y" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="goi-y" className="inline-flex items-center gap-2 text-base font-semibold">
                <Lightbulb aria-hidden className="size-4 text-muted-foreground" />
                Gợi ý
              </h2>
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={hintsOpen}
                aria-controls="goi-y-noi-dung"
                onClick={() => setHintsOpen((open) => !open)}
                className="sm:hidden"
              >
                {hintsOpen ? "Thu gọn" : "Xem gợi ý"}
                <ChevronDown
                  aria-hidden
                  className={cn("transition-transform duration-200 ease-out", hintsOpen && "rotate-180")}
                />
              </Button>
            </div>
            <div id="goi-y-noi-dung" className={cn("flex-col gap-4 sm:flex", hintsOpen ? "flex" : "hidden")}>
              {ideas.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-sm font-medium text-muted-foreground">Ý gợi ý</h3>
                  <ul className="list-disc pl-5 text-sm">
                    {ideas.map((idea, i) => (
                      <li key={i}>{idea}</li>
                    ))}
                  </ul>
                </div>
              )}
              {usefulWords.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Từ nên dùng
                    <span className="font-normal tabular-nums">
                      {" "}
                      (đã dùng {usefulWords.filter((word) => uses(text, word)).length}/{usefulWords.length})
                    </span>
                  </h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {usefulWords.map((word, i) => {
                      const used = uses(text, word);
                      return (
                        <li key={i}>
                          <Badge variant={used ? "secondary" : "outline"} lang="en">
                            {used && <Check aria-hidden />}
                            {word}
                            {used && <span className="sr-only"> (đã dùng)</span>}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor="writing" className="text-base font-semibold">
            Bài viết của bạn
          </Label>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {SAVE_LABELS[state]}
          </p>
        </div>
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
          className="min-h-64 text-base leading-relaxed sm:min-h-80 lg:min-h-[28rem]"
        />
        <WordMeter words={words} minWords={minWords} maxWords={maxWords} />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

const SAVE_LABELS: Record<SaveState, string> = {
  saved: "Đã lưu",
  unsaved: "Chưa lưu",
  saving: "Đang lưu…",
  failed: "Chưa lưu được",
};
