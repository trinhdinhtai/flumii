"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import { MAX_GRAMMAR_HIGHLIGHTS_PER_LINE, type DictationLine, type GrammarHighlight } from "@flumii/core";
import { GRAMMAR_POINT_CODES, grammarPointLabel, matchesGrammarPoint } from "../../../grammar-point-options";
import { saveGrammarHighlightsAction } from "../../actions";
import { IconButton } from "../../icon-button";
import { Field } from "./field";

/** A Grammar Highlight being written, its phrases one a line. */
type Draft = { key: number; point: string; phrases: string; explanation: string };

const toDrafts = (highlights: GrammarHighlight[]): Draft[] =>
  highlights.map(({ point, phrases, explanation }, key) => ({ key, point, phrases: phrases.join("\n"), explanation }));

const toHighlight = ({ point, phrases, explanation }: Draft): GrammarHighlight => ({
  point,
  phrases: phrases.split("\n").filter((phrase) => phrase.trim()),
  explanation,
});

/**
 * The Grammar Highlights of a saved line, each to change or delete, and one
 * more to add. Saved apart from the line's words, so in a published lesson
 * too no audio is made again.
 */
export function GrammarEditor({
  lessonId,
  line,
  onSaved,
}: {
  lessonId: string;
  line: DictationLine;
  /** Told what was saved. */
  onSaved: (highlights: GrammarHighlight[]) => void;
}) {
  const [drafts, setDrafts] = useState(() => toDrafts(line.grammarHighlights));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const id = `line-${line.id}-grammar`;

  // Saving the line's words may delete some: follow, but never lose what is being written.
  const saved = JSON.stringify(line.grammarHighlights);
  const [shown, setShown] = useState(saved);
  if (shown !== saved) {
    setShown(saved);
    if (!dirty) setDrafts(toDrafts(line.grammarHighlights));
  }

  function change(next: Draft[]) {
    setDrafts(next);
    setDirty(true);
  }
  const edit = (key: number, changes: Partial<Draft>) =>
    change(drafts.map((draft) => (draft.key === key ? { ...draft, ...changes } : draft)));

  function save() {
    startTransition(async () => {
      const highlights = drafts.map(toHighlight);
      // By its id: the line may have moved since.
      const result = await saveGrammarHighlightsAction(lessonId, line.id, highlights);
      setErrors(result.errors);
      if (result.errors.length > 0) return;
      setDirty(false);
      onSaved(highlights);
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      aria-label={`Ngữ pháp của câu ${line.position + 1}`}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-medium">Ngữ pháp trong câu</h4>
        {drafts.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Đoạn chữ được so với câu tiếng Anh đã lưu. Nếu vừa sửa câu, hãy lưu câu trước.
          </p>
        )}
      </div>
      {drafts.map((draft, i) => (
        <fieldset
          key={draft.key}
          disabled={pending}
          aria-label={`Mục ${i + 1}`}
          className="flex flex-col gap-4 border-t pt-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Mục {i + 1}</p>
            <IconButton
              hint="Xoá mục"
              label={`Xoá mục ngữ pháp ${i + 1} của câu ${line.position + 1}`}
              disabled={pending}
              onClick={() => change(drafts.filter(({ key }) => key !== draft.key))}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </div>
          <Field id={`${id}-${draft.key}-point`} label="Điểm ngữ pháp">
            <Combobox
              autoHighlight
              items={GRAMMAR_POINT_CODES}
              value={draft.point || null}
              disabled={pending}
              itemToStringLabel={grammarPointLabel}
              filter={matchesGrammarPoint}
              onValueChange={(point) => edit(draft.key, { point: point ?? "" })}
            >
              <ComboboxInput
                id={`${id}-${draft.key}-point`}
                // Its arrow would be one more stop for Tab, with no name to read out.
                showTrigger={false}
                placeholder="Tìm điểm ngữ pháp"
                disabled={pending}
                className="w-full"
              />
              <ComboboxContent>
                <ComboboxEmpty>Không có điểm nào khớp.</ComboboxEmpty>
                <ComboboxList>
                  {(code: string) => (
                    <ComboboxItem key={code} value={code}>
                      {grammarPointLabel(code)}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id={`${id}-${draft.key}-phrases`}
              label="Đoạn chữ trong câu"
              hint="Mỗi dòng một đoạn, theo đúng thứ tự trong câu."
            >
              <Textarea
                id={`${id}-${draft.key}-phrases`}
                lang="en"
                rows={2}
                spellCheck={false}
                value={draft.phrases}
                onChange={(event) => edit(draft.key, { phrases: event.target.value })}
              />
            </Field>
            <Field
              id={`${id}-${draft.key}-explanation`}
              label="Giải thích"
              hint="Một hai dòng tiếng Việt: vì sao câu này dùng điểm đó."
            >
              <Textarea
                id={`${id}-${draft.key}-explanation`}
                rows={2}
                value={draft.explanation}
                onChange={(event) => edit(draft.key, { explanation: event.target.value })}
              />
            </Field>
          </div>
        </fieldset>
      ))}
      {errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
          {errors.map((error, i) => (
            <li key={i}>{error}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {(drafts.length > 0 || dirty) && (
          <Button type="submit" variant="outline" disabled={pending || !dirty}>
            {pending ? "Đang lưu…" : "Lưu ngữ pháp"}
          </Button>
        )}
        {drafts.length < MAX_GRAMMAR_HIGHLIGHTS_PER_LINE && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() =>
              change([
                ...drafts,
                { key: Math.max(-1, ...drafts.map(({ key }) => key)) + 1, point: "", phrases: "", explanation: "" },
              ])
            }
          >
            <Plus />
            Thêm mục ngữ pháp
          </Button>
        )}
      </div>
    </form>
  );
}
