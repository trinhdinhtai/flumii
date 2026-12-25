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
import { GRAMMAR_POINT_CODES, grammarPointLabel, matchesGrammarPoint } from "../../grammar-point-options";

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
        items={GRAMMAR_POINT_CODES}
        value={value}
        disabled={disabled}
        itemToStringLabel={grammarPointLabel}
        filter={matchesGrammarPoint}
        onValueChange={onChange}
      >
        <ComboboxChips ref={anchor}>
          {value.map((code) => (
            <ComboboxChip key={code} removeLabel={`Bỏ điểm ${grammarPointLabel(code)}`}>
              {grammarPointLabel(code)}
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
                {grammarPointLabel(code)}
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
