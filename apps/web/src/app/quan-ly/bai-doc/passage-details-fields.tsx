"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Length, Level, Topic } from "@flumii/core";
import { LENGTH_ITEMS, LEVEL_ITEMS } from "./labels";

/**
 * The level, length and Topic pickers of a Passage, submitted with their
 * form as `level`, `length` and `topicId`.
 */
export function PassageDetailsFields({
  topics,
  level,
  length,
  topicId,
  disabled,
  onChange,
}: {
  topics: Topic[];
  level?: Level;
  length?: Length;
  topicId?: string;
  disabled?: boolean;
  onChange?: () => void;
}) {
  const topicItems = topics.map((topic) => ({
    value: topic.id,
    label: topic.name,
  }));

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field
        id="passage-level"
        label="Trình độ"
        name="level"
        placeholder="Chọn trình độ"
        items={LEVEL_ITEMS}
        defaultValue={level}
        disabled={disabled}
        onChange={onChange}
      />
      <Field
        id="passage-length"
        label="Độ dài"
        name="length"
        placeholder="Chọn độ dài"
        items={LENGTH_ITEMS}
        defaultValue={length}
        disabled={disabled}
        onChange={onChange}
      />
      <Field
        id="passage-topic"
        label="Chủ đề"
        name="topicId"
        placeholder="Chọn chủ đề"
        items={topicItems}
        defaultValue={topicId}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

function Field({
  id,
  label,
  name,
  placeholder,
  items,
  defaultValue,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  name: string;
  placeholder: string;
  items: { value: string; label: string }[];
  defaultValue?: string;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        name={name}
        items={items}
        defaultValue={defaultValue ?? null}
        disabled={disabled}
        required
        onValueChange={() => onChange?.()}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
