"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { GRAMMAR_POINTS, type GrammarPoint, type GrammarPointKey } from "@flumii/core";
import { foldName } from "@flumii/core/folded-name";

/** Finds a point by its name typed without accents too: "cau bi dong" finds "Câu bị động". */
function matches(point: GrammarPoint, query: string) {
  return foldName(point.name).includes(foldName(query.trim()));
}

/** The Grammar Points a Grammar Lesson teaches, any number of them, chosen from the catalogue. */
export function GrammarPointsField({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string;
  value: GrammarPointKey[];
  disabled?: boolean;
  onChange: (points: GrammarPointKey[]) => void;
}) {
  const anchor = useComboboxAnchor();
  const chosen = value.map((key) => GRAMMAR_POINTS.find((point) => point.key === key)!);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Bài này dạy điểm nào</Label>
      <Combobox
        multiple
        // So Enter takes the first match, and does not save the lesson.
        autoHighlight
        items={GRAMMAR_POINTS}
        value={chosen}
        itemToStringLabel={(point: GrammarPoint) => point.name}
        filter={matches}
        disabled={disabled}
        onValueChange={(points: GrammarPoint[]) => onChange(points.map(({ key }) => key))}
      >
        <ComboboxChips ref={anchor}>
          <ComboboxValue>
            {(points: GrammarPoint[]) => (
              <>
                {points.map((point) => (
                  <ComboboxChip key={point.key} showRemove={false} className="pr-0">
                    {point.name}
                    {/* The chip's own remove button has no name for a screen reader. */}
                    <ComboboxPrimitive.ChipRemove
                      aria-label={`Bỏ điểm ${point.name}`}
                      render={<Button variant="ghost" size="icon-xs" />}
                      className="-ml-1 opacity-50 hover:opacity-100"
                    >
                      <X />
                    </ComboboxPrimitive.ChipRemove>
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput id={id} placeholder={points.length === 0 ? "Tìm điểm ngữ pháp" : undefined} />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>Không có điểm nào khớp.</ComboboxEmpty>
          <ComboboxList>
            {(point: GrammarPoint) => (
              <ComboboxItem key={point.key} value={point}>
                {point.name}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <p className="text-sm text-muted-foreground">
        Chọn mọi điểm mà bài có giải thích. Đổi điểm không ảnh hưởng tới lần làm dở của người học.
      </p>
    </div>
  );
}
