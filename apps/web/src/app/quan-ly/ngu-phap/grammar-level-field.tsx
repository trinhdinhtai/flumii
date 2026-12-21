"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { GrammarLevel } from "@flumii/core";
import { GRAMMAR_LEVEL_ITEMS } from "./labels";

/** The CEFR level of a Grammar Lesson: in a form as `level`, or watched with `onChange`. */
export function GrammarLevelField({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string;
  value?: GrammarLevel;
  disabled?: boolean;
  onChange?: (level: GrammarLevel) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Trình độ</Label>
      <Select
        name="level"
        items={GRAMMAR_LEVEL_ITEMS}
        {...(onChange ? { value: value ?? null } : { defaultValue: value ?? null })}
        disabled={disabled}
        required
        onValueChange={(level) => level && onChange?.(level as GrammarLevel)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder="Chọn trình độ" />
        </SelectTrigger>
        <SelectContent>
          {GRAMMAR_LEVEL_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
