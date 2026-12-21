"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CurrentSentence, Direction, TranslationResult } from "@flumii/core";
import { submitTranslationAction } from "../../actions";
import { DIRECTION_LABELS, sourceLang, targetLang } from "../../labels";
import { useRunXp } from "./run-xp";

/**
 * The Sentence being translated: the Learner types and submits up to their
 * tries left, then sees the answers and moves on.
 */
export function TranslationForm({
  passageId,
  direction,
  sentence,
  sentenceCount,
}: {
  passageId: string;
  direction: Direction;
  sentence: CurrentSentence;
  sentenceCount: number;
}) {
  const router = useRouter();
  const { setXp } = useRunXp();
  const [text, setText] = useState("");
  const [tries, setTries] = useState(sentence.attempts);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [moving, startMoving] = useTransition();
  const done = result?.done ?? false;
  const attemptsLeft = result?.attemptsLeft ?? sentence.attemptsLeft;

  function submit() {
    if (pending || done) return;
    if (!text.trim()) {
      setError("Bạn chưa nhập bản dịch.");
      return;
    }
    startTransition(async () => {
      const state = await submitTranslationAction(
        passageId,
        sentence.position,
        direction,
        text,
      );
      if (!state.ok) {
        setError(state.error);
        return;
      }
      setError(null);
      if (state.result.xp > 0) setXp(state.result.xp);
      setResult(state.result);
      setTries((earlier) => [...earlier, text.trim()]);
    });
  }

  const inputId = `translation-${sentence.position}`;
  const [answer, ...otherAnswers] = result?.acceptedTranslations ?? [];

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          Câu {sentence.position + 1}/{sentenceCount} · {DIRECTION_LABELS[direction]}
        </p>
        <h1 lang={sourceLang(direction)} className="text-xl font-medium">
          {sentence.text}
        </h1>
      </div>

      {tries.length > 0 && (
        <ol className="flex flex-col gap-1 text-sm" aria-label="Các lần đã thử">
          {tries.map((attempt, i) => (
            <li key={i} className="flex items-start gap-1.5">
              {done && i === tries.length - 1 && result?.grade === "correct" ? (
                <CircleCheck aria-label="Đúng" className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <CircleX aria-label="Chưa khớp" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <span lang={targetLang(direction)}>{attempt}</span>
            </li>
          ))}
        </ol>
      )}

      {done ? (
        <div aria-live="polite" className="flex flex-col gap-3">
          {result?.grade === "correct" ? (
            <p className="font-medium text-primary">Đúng! Bản dịch khớp đáp án.</p>
          ) : (
            <p className="font-medium">Hết lần thử. Hãy so bản dịch của bạn với đáp án.</p>
          )}
          {answer && (
            <div className="flex flex-col gap-1 rounded-xl bg-muted/50 p-3">
              <p className="text-sm text-muted-foreground">Đáp án</p>
              <p lang={targetLang(direction)}>{answer}</p>
            </div>
          )}
          {otherAnswers.length > 0 && (
            <div className="flex flex-col gap-1 rounded-xl bg-muted/50 p-3">
              <p className="text-sm text-muted-foreground">Cách dịch khác</p>
              <ul className="flex flex-col gap-1">
                {otherAnswers.map((other) => (
                  <li key={other} lang={targetLang(direction)}>
                    {other}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button
            size="lg"
            className="h-12 text-base"
            disabled={moving}
            autoFocus
            onClick={() => startMoving(() => router.refresh())}
          >
            Tiếp tục
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Label htmlFor={inputId} className="sr-only">
            Bản dịch của bạn
          </Label>
          <Textarea
            id={inputId}
            lang={targetLang(direction)}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter submits; Shift+Enter starts a new line.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            rows={3}
            autoFocus
            disabled={pending}
            placeholder={
              direction === "en-vi" ? "Gõ bản dịch tiếng Việt…" : "Gõ bản dịch tiếng Anh…"
            }
          />
          <div aria-live="polite" className="text-sm">
            {error ? (
              <p className="text-destructive">{error}</p>
            ) : result ? (
              <p>
                Chưa khớp đáp án nào. Bạn còn{" "}
                <span className="tabular-nums">{attemptsLeft}</span> lần thử.
              </p>
            ) : (
              <p className="text-muted-foreground">
                Bạn có <span className="tabular-nums">{attemptsLeft}</span> lần thử.
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            {pending ? "Đang chấm…" : "Nộp bản dịch"}
          </Button>
        </form>
      )}
    </section>
  );
}
