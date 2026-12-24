"use client";

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { GRAMMAR_POINTS, grammarPointName, slugify } from "@flumii/core";

const CODES: string[] = GRAMMAR_POINTS.map(({ code }) => code);

/** What the Grammar Point `code` shows as. */
const nameOf = (code: string) => grammarPointName(code) ?? code;

/** Which Grammar Points of the catalogue a Grammar Lesson teaches, by their codes. */
export function GrammarPointsField({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string;
  value: string[];
  disabled?: boolean;
  onChange: (points: string[]) => void;
}) {
  const anchor = useComboboxAnchor();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Bài này dạy điểm nào</Label>
      <Combobox
        multiple
        autoHighlight
        items={CODES}
        value={value}
        disabled={disabled}
        itemToStringLabel={nameOf}
        // Found without its accents too: "bi dong" finds "Câu bị động".
        filter={(code, query) => slugify(nameOf(code)).includes(slugify(query))}
        onValueChange={onChange}
      >
        <ComboboxChips ref={anchor}>
          {value.map((code) => (
            <ComboboxChip key={code} removeLabel={`Bỏ điểm ${nameOf(code)}`}>
              {nameOf(code)}
            </ComboboxChip>
          ))}
          <ComboboxChipsInput
            id={id}
            aria-describedby={`${id}-hint`}
            placeholder={value.length === 0 ? "Tìm điểm ngữ pháp" : undefined}
          />
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>Không có điểm nào khớp.</ComboboxEmpty>
          <ComboboxList>
            {(code: string) => (
              <ComboboxItem key={code} value={code}>
                {nameOf(code)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        Chọn một hoặc vài điểm gần nhau.
      </p>
    </div>
  );
}
