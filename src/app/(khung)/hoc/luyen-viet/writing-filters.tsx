"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WRITING_LEVELS, WRITING_TYPES } from "@/core";

const ALL = "all";

const FILTERS = [
  {
    name: "trinh-do",
    label: "Trình độ",
    items: [
      { value: ALL, label: "Mọi trình độ" },
      ...WRITING_LEVELS.map((level) => ({ value: level, label: `Trình độ ${level}` })),
    ],
  },
  {
    name: "dang-bai",
    label: "Dạng bài",
    items: [
      { value: ALL, label: "Mọi dạng bài" },
      ...WRITING_TYPES.map((type) => ({ value: type.key, label: type.name })),
    ],
  },
];

/** Picks the level and Writing Type of the Writing Prompt list through the page's URL. */
export function WritingFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function choose(name: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === ALL) next.delete(name);
    else next.set(name, value);
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname));
  }

  return (
    <div className="grid grid-cols-2 gap-3" aria-busy={pending}>
      {FILTERS.map((filter) => (
        <Select
          key={filter.name}
          items={filter.items}
          value={searchParams.get(filter.name) ?? ALL}
          onValueChange={(value) => choose(filter.name, value)}
        >
          <SelectTrigger aria-label={`Lọc theo ${filter.label.toLowerCase()}`} className="w-full">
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
