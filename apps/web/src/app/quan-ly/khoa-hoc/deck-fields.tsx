"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VOCABULARY_TOPICS, type CuratedDeckDetails } from "@flumii/core";

type Item = { value: string; label: string };

const TOPIC_ITEMS: Item[] = VOCABULARY_TOPICS.map((topic) => ({
  value: topic.key,
  label: topic.name,
}));

/**
 * A Curated Deck's Vocabulary Topic and level, submitted with their form as
 * `topicKey` and `level`. `levels` are the labels of the Course's scale.
 */
export function DeckFields({
  levels,
  deck,
  disabled,
  onChange,
}: {
  levels: Item[];
  deck?: CuratedDeckDetails;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Picker
        id="deck-topic"
        label="Chủ đề"
        name="topicKey"
        placeholder="Chọn chủ đề"
        items={TOPIC_ITEMS}
        defaultValue={deck?.topicKey}
        disabled={disabled}
        onChange={onChange}
      />
      <Picker
        id="deck-level"
        label="Trình độ"
        name="level"
        placeholder="Chọn trình độ"
        items={levels}
        defaultValue={deck?.level}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

function Picker({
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
  items: Item[];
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
