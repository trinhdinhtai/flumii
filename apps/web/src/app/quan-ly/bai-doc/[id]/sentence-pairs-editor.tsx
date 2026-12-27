"use client";

import { useRef, useState, useTransition } from "react";
import { Merge, Save, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Side } from "@flumii/core";
import {
  editSentenceAction,
  mergeSentencesAction,
  splitSentenceAction,
} from "../actions";
import { SIDE_LABELS } from "../labels";

/**
 * A draft's Sentences as English–Vietnamese pairs side by side, each one
 * editable, mergeable with the next on its side, and splittable at the
 * cursor.
 */
export function SentencePairsEditor({
  passageId,
  english,
  vietnamese,
}: {
  passageId: string;
  english: string[];
  vietnamese: string[];
}) {
  const sides = { english, vietnamese };
  const rows = Math.max(english.length, vietnamese.length);

  return (
    <div className="flex flex-col gap-3">
      <div className="hidden grid-cols-[2rem_1fr_1fr] gap-4 text-sm font-medium text-muted-foreground md:grid">
        <span />
        <span>Tiếng Anh ({english.length} câu)</span>
        <span>Tiếng Việt ({vietnamese.length} câu)</span>
      </div>
      <ol className="flex flex-col gap-3">
        {Array.from({ length: rows }, (_, position) => (
          <li
            key={position}
            className="grid gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 md:grid-cols-[2rem_1fr_1fr] md:gap-4"
          >
            <span className="pt-2 text-sm text-muted-foreground tabular-nums">
              {position + 1}
            </span>
            {(["english", "vietnamese"] as const).map((side) => {
              const text = sides[side][position];
              return text === undefined ? (
                <p
                  key={side}
                  className="rounded-lg border border-dashed px-2.5 py-2 text-sm text-muted-foreground"
                >
                  Bên {SIDE_LABELS[side]} không có câu {position + 1}.
                </p>
              ) : (
                <SentenceCell
                  // A new text from the server starts the cell afresh.
                  key={`${side}-${text}`}
                  passageId={passageId}
                  side={side}
                  position={position}
                  text={text}
                  last={position === sides[side].length - 1}
                />
              );
            })}
          </li>
        ))}
      </ol>
    </div>
  );
}

function SentenceCell({
  passageId,
  side,
  position,
  text,
  last,
}: {
  passageId: string;
  side: Side;
  position: number;
  text: string;
  last: boolean;
}) {
  const [value, setValue] = useState(text);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dirty = value !== text;
  const label = `Câu ${position + 1} bên ${SIDE_LABELS[side]}`;

  function run(work: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await work();
      } catch {
        setError("Không lưu được. Hãy thử lại.");
      }
    });
  }

  function split() {
    const at = textareaRef.current?.selectionStart ?? 0;
    if (at <= 0 || at >= value.length) {
      setError("Hãy đặt con trỏ vào chỗ cần tách rồi bấm Tách.");
      return;
    }
    run(() => splitSentenceAction(passageId, side, position, value, at));
  }

  function merge() {
    run(async () => {
      if (dirty) await editSentenceAction(passageId, side, position, value);
      await mergeSentencesAction(passageId, side, position);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        ref={textareaRef}
        aria-label={label}
        value={value}
        disabled={pending}
        aria-invalid={!value.trim() ? true : undefined}
        onChange={(event) => setValue(event.target.value)}
        className="min-h-12"
      />
      <div className="flex flex-wrap items-center gap-1">
        <Button
          size="xs"
          variant={dirty ? "default" : "ghost"}
          disabled={!dirty || pending}
          onClick={() =>
            run(() => editSentenceAction(passageId, side, position, value))
          }
        >
          <Save />
          Lưu
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={pending}
          onClick={split}
          aria-label={`Tách ${label.toLowerCase()} tại con trỏ`}
        >
          <Scissors />
          Tách
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={last || pending}
          onClick={merge}
          aria-label={`Gộp ${label.toLowerCase()} với câu sau`}
        >
          <Merge />
          Gộp với câu sau
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
