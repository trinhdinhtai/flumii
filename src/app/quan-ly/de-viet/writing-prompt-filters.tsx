"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WRITING_LEVEL_ITEMS, WRITING_STATE_ITEMS, WRITING_TOPIC_ITEMS, WRITING_TYPE_ITEMS } from "./labels";

const ALL = "all";

const FILTERS = [
  { name: "trinh-do", label: "Trình độ", items: WRITING_LEVEL_ITEMS },
  { name: "dang-bai", label: "Dạng bài", items: WRITING_TYPE_ITEMS },
  { name: "chu-de", label: "Chủ đề", items: WRITING_TOPIC_ITEMS },
  { name: "trang-thai", label: "Trạng thái", items: WRITING_STATE_ITEMS },
];

/** Filters the Writing Prompt list through the page's URL, one picker per field. */
export function WritingPromptFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function setFilter(name: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === ALL) next.delete(name);
    else next.set(name, value);
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname);
    });
  }

  return (
    <div className="flex flex-wrap gap-3" aria-busy={pending}>
      {FILTERS.map((filter) => {
        const items = [
          { value: ALL, label: `${filter.label}: tất cả` },
          ...filter.items.map((item) => ({ ...item, label: `${filter.label}: ${item.label}` })),
        ];
        return (
          <Select
            key={filter.name}
            items={items}
            value={searchParams.get(filter.name) ?? ALL}
            onValueChange={(value) => setFilter(filter.name, value)}
          >
            <SelectTrigger aria-label={`Lọc theo ${filter.label.toLowerCase()}`} className="min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      })}
    </div>
  );
}
