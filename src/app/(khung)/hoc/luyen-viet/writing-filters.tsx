"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WRITING_LEVELS, WRITING_TYPES } from "@/core";
import { DEFAULT_WRITING_TYPE, writingTypeFromParam } from "@/app/hoc/luyen-viet/labels";

const ALL = "all";

const MODES = WRITING_TYPES.map((type) => ({ value: type.key, label: type.name }));

const LEVELS = [
  { value: ALL, label: "Mọi trình độ" },
  ...WRITING_LEVELS.map((level) => ({ value: level, label: `Trình độ ${level}` })),
];

/**
 * Picks the practice mode (Writing Type) and level of the Writing Prompt
 * list through the page's URL: the modes as a row of choices, one always
 * chosen, as they are the first thing to pick, the level beside them.
 */
export function WritingFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function choose(name: string, value: string | null | undefined) {
    const next = new URLSearchParams(searchParams);
    // The default mode is the page without one, so its URL stays plain.
    if (!value || value === ALL || (name === "dang-bai" && value === DEFAULT_WRITING_TYPE)) next.delete(name);
    else next.set(name, value);
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  const mode = writingTypeFromParam(searchParams.get("dang-bai"));

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      aria-busy={pending}
    >
      {/* On phones the modes scroll sideways rather than wrap. */}
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ToggleGroup
          variant="outline"
          aria-label="Chế độ luyện"
          value={[mode]}
          onValueChange={(value) => {
            // Choosing the mode already chosen leaves it chosen.
            if (value[0]) choose("dang-bai", value[0]);
          }}
        >
          {MODES.map((item) => (
            <ToggleGroupItem
              key={item.value}
              value={item.value}
              className="shrink-0 px-3 aria-pressed:border-primary/40 aria-pressed:bg-sidebar-accent aria-pressed:text-sidebar-accent-foreground"
            >
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Select
        items={LEVELS}
        value={searchParams.get("trinh-do") ?? ALL}
        onValueChange={(value) => choose("trinh-do", value)}
      >
        <SelectTrigger aria-label="Lọc theo trình độ" className="w-full sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LEVELS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
