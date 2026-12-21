"use client";

import { debounce, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DICTATION_LESSON_STATUSES, LEVELS } from "@flumii/core";
import { STATUS_LABELS, STATUS_SLUGS, STATUS_SLUG_VALUES } from "../labels";

/** How long after the last keystroke the search runs. */
const DEBOUNCE_MS = 300;

const ALL = "all";

const LEVEL_ITEMS = [
  { value: ALL, label: "Mọi trình độ" },
  ...LEVELS.map((level) => ({ value: level, label: `Trình độ ${level}` })),
];

const STATUS_ITEMS = [
  { value: ALL, label: "Mọi trạng thái" },
  ...DICTATION_LESSON_STATUSES.map((status) => ({ value: STATUS_SLUGS[status], label: STATUS_LABELS[status] })),
];

/** The page searches on the server: each change asks it again. */
const OPTIONS = { shallow: false, scroll: false } as const;

/**
 * Searches the Dictation Lessons of a Collection by title, and songs by
 * their singer too, and filters them by level and status, all kept in the
 * address so a reload or Back keeps them.
 */
export function DictationLessonFilters({ songs = false }: { songs?: boolean }) {
  const [filters, setFilters] = useQueryStates(
    {
      tim: parseAsString.withDefault(""),
      "cap-do": parseAsStringLiteral(LEVELS),
      "trang-thai": parseAsStringLiteral(STATUS_SLUG_VALUES),
    },
    OPTIONS,
  );

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_auto]">
      <div className="relative col-span-2 sm:col-span-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={filters.tim}
          onChange={(event) => {
            const term = event.target.value;
            // Cleared, the box empties the address at once.
            void setFilters({ tim: term || null }, { limitUrlUpdates: term ? debounce(DEBOUNCE_MS) : undefined });
          }}
          placeholder={songs ? "Tìm theo tên bài hoặc ca sĩ" : "Tìm theo tiêu đề"}
          aria-label={songs ? "Tìm bài hát theo tên bài hoặc ca sĩ" : "Tìm bài theo tiêu đề"}
          autoComplete="off"
          className="h-9 pl-9"
        />
      </div>
      <Select
        items={LEVEL_ITEMS}
        value={filters["cap-do"] ?? ALL}
        onValueChange={(value) => void setFilters({ "cap-do": value === ALL ? null : (value as (typeof LEVELS)[number]) })}
      >
        <SelectTrigger aria-label="Lọc theo trình độ" className="w-full data-[size=default]:h-9 sm:min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LEVEL_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        items={STATUS_ITEMS}
        value={filters["trang-thai"] ?? ALL}
        onValueChange={(value) =>
          void setFilters({ "trang-thai": value === ALL ? null : (value as (typeof STATUS_SLUG_VALUES)[number]) })
        }
      >
        <SelectTrigger aria-label="Lọc theo trạng thái" className="w-full data-[size=default]:h-9 sm:min-w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {STATUS_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
