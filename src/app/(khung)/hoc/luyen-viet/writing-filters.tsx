"use client";

import { WRITING_TYPE_ICONS } from "@/app/hoc/luyen-viet/type-icons";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WRITING_LEVELS, WRITING_TYPES, type WritingTypeKey } from "@/core";
import { DEFAULT_WRITING_TYPE, writingTypeFromParam } from "@/app/hoc/luyen-viet/labels";

const ALL = "all";

const MODES = WRITING_TYPES.map((type) => ({ value: type.key as WritingTypeKey, label: type.name }));

const LEVELS = [
  { value: ALL, label: "Mọi trình độ" },
  ...WRITING_LEVELS.map((level) => ({ value: level, label: `Trình độ ${level}` })),
];

/** Sets the search param `name` of the page's URL; `all`, empty or the default mode removes it. */
function useChoose() {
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

  return { choose, pending, searchParams };
}

/**
 * The practice modes (Writing Types) as a row of choices, one always
 * chosen: the first thing to pick on Luyện viết.
 */
export function ModePicker({
  counts,
}: {
  /** How many prompts each mode has at the chosen level. */
  counts: Record<WritingTypeKey, number>;
}) {
  const { choose, pending, searchParams } = useChoose();
  const mode = writingTypeFromParam(searchParams.get("dang-bai"));

  return (
    // On phones the modes scroll sideways rather than wrap.
    <div aria-busy={pending} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ToggleGroup
        spacing={1}
        aria-label="Chế độ luyện"
        value={[mode]}
        onValueChange={(value) => {
          // Choosing the mode already chosen leaves it chosen.
          if (value[0]) choose("dang-bai", value[0]);
        }}
      >
        {MODES.map((item) => {
          const count = counts[item.value];
          const Icon = WRITING_TYPE_ICONS[item.value];
          return (
            <ToggleGroupItem
              key={item.value}
              value={item.value}
              // A mode without prompts here cannot be picked, unless it is the one shown.
              disabled={count === 0 && item.value !== mode}
              // Tabs: the chosen mode underlined in amber, on the row's own rule.
              className="-mb-px h-11 shrink-0 rounded-none border-b-2 border-transparent px-3 text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:border-primary aria-pressed:bg-transparent aria-pressed:text-foreground"
            >
              <Icon aria-hidden />
              {item.label}
              <span className="font-normal tabular-nums opacity-70">
                <span className="sr-only">, </span>
                {count}
                <span className="sr-only"> đề</span>
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
}

/** The level of the chosen mode's prompts, beside the list's heading. */
export function LevelFilter() {
  const { choose, pending, searchParams } = useChoose();
  return (
    <Select
      items={LEVELS}
      value={searchParams.get("trinh-do") ?? ALL}
      onValueChange={(value) => choose("trinh-do", value)}
    >
      <SelectTrigger aria-label="Lọc theo trình độ" aria-busy={pending} className="w-40 sm:w-44">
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
  );
}
