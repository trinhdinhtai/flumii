"use client";

import { useState, useTransition } from "react";
import { Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { WritingLevel, WritingPrompt, WritingPromptInput, WritingTopicKey, WritingTypeKey } from "@flumii/core";
import {
  createWritingPromptAction,
  saveWritingPromptAction,
  type WritingPromptFormState,
} from "./actions";
import { WRITING_LEVEL_ITEMS, WRITING_TOPIC_ITEMS, WRITING_TYPE_ITEMS } from "./labels";

/** Every part of a Writing Prompt as the form holds it. */
type Fields = {
  level: WritingLevel | null;
  type: WritingTypeKey | null;
  topic: WritingTopicKey | null;
  english: string;
  vietnamese: string;
  minWords: string;
  maxWords: string;
  /** One idea per line. */
  ideas: string;
  /** One word or phrase per line. */
  usefulWords: string;
};

const EMPTY: Fields = {
  level: null,
  type: null,
  topic: null,
  english: "",
  vietnamese: "",
  minWords: "",
  maxWords: "",
  ideas: "",
  usefulWords: "",
};

function fieldsOf(prompt: WritingPrompt): Fields {
  return {
    level: prompt.level,
    type: prompt.type,
    topic: prompt.topic,
    english: prompt.english,
    vietnamese: prompt.vietnamese,
    minWords: String(prompt.minWords),
    maxWords: String(prompt.maxWords),
    ideas: prompt.ideas.join("\n"),
    usefulWords: prompt.usefulWords.join("\n"),
  };
}

function inputOf(fields: Fields): WritingPromptInput {
  return {
    ...fields,
    level: fields.level as WritingLevel,
    type: fields.type as WritingTypeKey,
    topic: fields.topic as WritingTopicKey,
    minWords: Number(fields.minWords || NaN),
    maxWords: Number(fields.maxWords || NaN),
    ideas: fields.ideas.split("\n"),
    usefulWords: fields.usefulWords.split("\n"),
  };
}

/**
 * Writes a new Writing Prompt, or changes every part of `prompt`. Ideas and
 * useful words are one per line, and may be left empty.
 */
export function WritingPromptForm({ prompt }: { prompt?: WritingPrompt }) {
  const [fields, setFields] = useState<Fields>(prompt ? fieldsOf(prompt) : EMPTY);
  const [state, setState] = useState<WritingPromptFormState>({ errors: [] });
  const [pending, startTransition] = useTransition();

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((old) => ({ ...old, [key]: value }));
    setState({ errors: [] });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const input = inputOf(fields);
      setState(prompt ? await saveWritingPromptAction(prompt.id, input) : await createWritingPromptAction(input));
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <PickField
          id="writing-level"
          label="Trình độ"
          placeholder="Chọn trình độ"
          items={WRITING_LEVEL_ITEMS}
          value={fields.level}
          disabled={pending}
          onChange={(level) => set("level", level as WritingLevel)}
        />
        <PickField
          id="writing-type"
          label="Dạng bài"
          placeholder="Chọn dạng bài"
          items={WRITING_TYPE_ITEMS}
          value={fields.type}
          disabled={pending}
          onChange={(type) => set("type", type as WritingTypeKey)}
        />
        <PickField
          id="writing-topic"
          label="Chủ đề"
          placeholder="Chọn chủ đề"
          items={WRITING_TOPIC_ITEMS}
          value={fields.topic}
          disabled={pending}
          onChange={(topic) => set("topic", topic as WritingTopicKey)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="writing-english">Đề tiếng Anh</Label>
        <Textarea
          id="writing-english"
          lang="en"
          rows={4}
          value={fields.english}
          disabled={pending}
          placeholder="Ví dụ: Write an email to a friend about your last weekend."
          onChange={(e) => set("english", e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="writing-vietnamese">Bản dịch tiếng Việt</Label>
        <Textarea
          id="writing-vietnamese"
          rows={4}
          value={fields.vietnamese}
          disabled={pending}
          placeholder="Ví dụ: Viết email cho một người bạn kể về cuối tuần vừa rồi của bạn."
          onChange={(e) => set("vietnamese", e.target.value)}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Số từ gợi ý</legend>
        <div className="flex items-center gap-3">
          <Input
            aria-label="Số từ gợi ý, mức thấp"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className="w-28"
            value={fields.minWords}
            disabled={pending}
            placeholder="Từ"
            onChange={(e) => set("minWords", e.target.value)}
          />
          <span aria-hidden className="text-muted-foreground">
            –
          </span>
          <Input
            aria-label="Số từ gợi ý, mức cao"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className="w-28"
            value={fields.maxWords}
            disabled={pending}
            placeholder="Đến"
            onChange={(e) => set("maxWords", e.target.value)}
          />
          <span className="text-sm text-muted-foreground">từ</span>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="writing-ideas">Ý gợi ý (không bắt buộc)</Label>
          <Textarea
            id="writing-ideas"
            rows={4}
            value={fields.ideas}
            disabled={pending}
            placeholder={"Mỗi dòng một ý, ví dụ:\nBạn đã đi đâu?\nBạn đã làm gì?"}
            onChange={(e) => set("ideas", e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="writing-useful-words">Từ nên dùng (không bắt buộc)</Label>
          <Textarea
            id="writing-useful-words"
            lang="en"
            rows={4}
            value={fields.usefulWords}
            disabled={pending}
            placeholder={"Mỗi dòng một từ, ví dụ:\nweekend\nvisit"}
            onChange={(e) => set("usefulWords", e.target.value)}
          />
        </div>
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">Ý gợi ý và từ nên dùng chủ yếu dành cho đề A1–B1.</p>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending} className="self-start">
            {prompt ? <Save /> : <Plus />}
            {prompt ? "Lưu đề" : "Tạo bản nháp"}
          </Button>
          {state.saved && (
            <p role="status" className="text-sm text-muted-foreground">
              Đã lưu.
            </p>
          )}
        </div>
        {state.errors.length > 0 && (
          <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
            {state.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}

function PickField({
  id,
  label,
  placeholder,
  items,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  items: { value: string; label: string }[];
  value: string | null;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select items={items} value={value} disabled={disabled} onValueChange={(v) => v && onChange(v)}>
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
