import { useEffect, useRef, useState } from "react";
import type { WordDraft } from "@flumii/core";
import { partOfSpeechLabel } from "@flumii/core/part-of-speech";
import { LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { openSignIn } from "@/lib/flumii";
import { ask, unreachable } from "@/lib/messages";

/** As the app says it (personal-word-controls.tsx). */
const NO_ANSWER = "Chưa kết nối được tới AI. Hãy kiểm tra mạng rồi thử lại, hoặc tự điền.";

/**
 * Having AI draft the term that `readTerm` gives: as the Learner presses, or
 * once as the form opens with `draftOnOpen`, which they pressed for. Never two at
 * once. `onDrafts` gets what came, one draft or more; as the opening one is
 * kept, it may only call state setters and refs.
 */
export function useWordDrafter({
  draftOnOpen,
  readTerm,
  onNoTerm,
  onDrafts,
}: {
  draftOnOpen: boolean;
  readTerm: () => string;
  /** There was no term to draft. */
  onNoTerm: () => void;
  onDrafts: (drafts: WordDraft[]) => void;
}) {
  const [drafts, setDrafts] = useState<WordDraft[]>([]);
  const [error, setError] = useState<{ text: string; signedOut?: boolean } | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  // Not a transition: React would hold those of the next form until this one, left behind, is done.
  const [drafting, setDrafting] = useState(false);
  const busy = useRef(false);

  async function draft() {
    if (busy.current) return;
    const term = readTerm().trim();
    if (!term) {
      setError({ text: "Hãy nhập từ cần soạn trước." });
      onNoTerm();
      return;
    }
    busy.current = true;
    setError(null);
    setDrafting(true);
    const answer = await ask({ type: "draft-words", term }).catch(unreachable);
    busy.current = false;
    setDrafting(false);
    if (answer.status === "drafted") {
      setRemaining(answer.remaining);
      setDrafts(answer.drafts);
      onDrafts(answer.drafts);
    } else if (answer.status === "refused") {
      if (answer.remaining !== undefined) setRemaining(answer.remaining);
      setError({ text: answer.error });
    } else if (answer.status === "signed-out") {
      setError({ text: "Đăng nhập Flumii rồi bấm soạn lại.", signedOut: true });
    } else {
      setError({ text: NO_ANSWER });
    }
  }

  useEffect(() => {
    // The Learner asked for it where they opened this form.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draftOnOpen) void draft();
    // Once, as the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { drafts, error, remaining, drafting, draft };
}

/**
 * The button to have AI draft the term, the drafts to pick from when there
 * are several, and how it went, with the tries left today.
 */
export function WordDrafter({
  drafter: { drafts, error, remaining, drafting, draft },
  picked,
  onPick,
  disabled,
  autoFocus,
}: {
  drafter: ReturnType<typeof useWordDrafter>;
  /** The part of speech of the draft in the form. */
  picked: string | null;
  onPick: (draft: WordDraft) => void;
  disabled: boolean;
  autoFocus: boolean;
}) {
  const none = remaining === 0;
  return (
    <div className="flex flex-col items-start gap-2">
      {/* Focusable while it waits, so focus is not lost when the drafts come. */}
      <Button
        variant="outline"
        className="w-full"
        disabled={drafting || none || disabled}
        focusableWhenDisabled
        autoFocus={autoFocus}
        onClick={draft}
      >
        {drafting ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : <Sparkles aria-hidden />}
        {drafting ? "AI đang soạn…" : "Soạn bằng AI"}
      </Button>
      {drafts.length > 1 && (
        <ToggleGroup
          variant="outline"
          size="sm"
          aria-label="Chọn bản nháp của AI"
          value={picked ? [picked] : []}
          onValueChange={([value]) => {
            const chosen = drafts.find(({ partOfSpeech }) => partOfSpeech === value);
            if (chosen) onPick(chosen);
          }}
          disabled={disabled}
          className="w-full flex-wrap"
        >
          {drafts.map(({ partOfSpeech, meaning }) => (
            <ToggleGroupItem
              key={partOfSpeech}
              value={partOfSpeech}
              className="h-auto max-w-full shrink py-1 text-left whitespace-normal"
            >
              <span className="shrink-0 font-medium">{partOfSpeechLabel(partOfSpeech)}</span>
              <span className="text-muted-foreground">{meaning}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div aria-live="polite" className="flex flex-col items-start gap-2 empty:hidden">
        {error && <p className="text-destructive">{error.text}</p>}
        {error?.signedOut && (
          <Button variant="outline" size="sm" onClick={openSignIn}>
            Đăng nhập Flumii
          </Button>
        )}
        {!error && drafts.length > 0 && (
          <p className="text-muted-foreground">
            AI có thể sai: hãy kiểm tra các ô trước khi lưu.{" "}
            {none ? "Bạn đã hết lượt AI soạn từ hôm nay." : `Còn ${remaining} lượt AI soạn từ hôm nay.`}
          </p>
        )}
      </div>
    </div>
  );
}
