"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LevelScale } from "@flumii/core";
import { LEVEL_SCALE_ITEMS } from "./labels";

/**
 * A Course's name and level scale, submitted with their form as `title` and
 * `levelScale`. The scale is locked once the Course has Curated Decks.
 */
export function CourseFields({
  title,
  levelScale,
  scaleLocked = false,
  disabled,
  onChange,
}: {
  title?: string;
  levelScale?: LevelScale;
  scaleLocked?: boolean;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor="course-title">Tên khoá học</Label>
        <Input
          id="course-title"
          name="title"
          required
          maxLength={80}
          defaultValue={title}
          disabled={disabled}
          placeholder="Ví dụ: IELTS"
          onChange={onChange}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="course-level-scale">Thang trình độ</Label>
        <Select
          name="levelScale"
          items={LEVEL_SCALE_ITEMS}
          defaultValue={levelScale ?? null}
          disabled={disabled}
          readOnly={scaleLocked}
          required
          onValueChange={() => onChange?.()}
        >
          <SelectTrigger
            id="course-level-scale"
            className="w-full"
            aria-describedby={scaleLocked ? "course-level-scale-note" : undefined}
          >
            <SelectValue placeholder="Chọn thang trình độ" />
          </SelectTrigger>
          <SelectContent>
            {LEVEL_SCALE_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {scaleLocked && (
          <p id="course-level-scale-note" className="text-sm text-muted-foreground">
            Khoá học đã có bộ từ nên giữ nguyên thang trình độ.
          </p>
        )}
      </div>
    </div>
  );
}
