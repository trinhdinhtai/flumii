"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WRITING_LEVELS, WRITING_TYPES, type WritingTopicKey, type WritingTypeKey } from "@/core";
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
    // Another mode has other topics.
    if (name === "dang-bai") next.delete("chu-de");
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
        variant="outline"
        aria-label="Chế độ luyện"
        value={[mode]}
        onValueChange={(value) => {
          // Choosing the mode already chosen leaves it chosen.
          if (value[0]) choose("dang-bai", value[0]);
        }}
      >
        {MODES.map((item) => {
          const count = counts[item.value];
          return (
            <ToggleGroupItem
              key={item.value}
              value={item.value}
              // A mode without prompts here cannot be picked, unless it is the one shown.
              disabled={count === 0 && item.value !== mode}
              className="shrink-0 px-3 aria-pressed:border-primary/40 aria-pressed:bg-sidebar-accent aria-pressed:text-sidebar-accent-foreground"
            >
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

/**
 * The topic and level of the chosen mode's prompts, beside its heading.
 * Only the topics the mode has prompts for are offered, with how many.
 */
export function PromptFilters({
  topics,
}: {
  topics: { key: WritingTopicKey; name: string; count: number }[];
}) {
  const { choose, pending, searchParams } = useChoose();
  const topicItems = [
    { value: ALL, label: "Mọi chủ đề" },
    ...topics.map((topic) => ({ value: topic.key, label: `${topic.name} (${topic.count})` })),
  ];
  const chosenTopic = searchParams.get("chu-de");

  const filters = [
    {
      name: "chu-de",
      label: "chủ đề",
      items: topicItems,
      // A topic this mode has no prompts for shows as every topic.
      value: topicItems.some((item) => item.value === chosenTopic) ? chosenTopic! : ALL,
    },
    { name: "trinh-do", label: "trình độ", items: LEVELS, value: searchParams.get("trinh-do") ?? ALL },
  ];

  return (
    <div aria-busy={pending} className="grid grid-cols-2 gap-2 sm:flex">
      {filters.map((filter) => (
        <Select
          key={filter.name}
          items={filter.items}
          value={filter.value}
          onValueChange={(value) => choose(filter.name, value)}
        >
          <SelectTrigger aria-label={`Lọc theo ${filter.label}`} className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {filter.items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
    </div>
  );
}
