"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Topic } from "@flumii/core";
import { LEVEL_ITEMS, STATE_LABELS } from "./labels";

const ALL = "all";

/** Filters the Passage list through the page's URL, one picker per field. */
export function PassageFilters({ topics }: { topics: Topic[] }) {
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

  const filters = [
    {
      name: "trang-thai",
      label: "Trạng thái",
      items: Object.entries(STATE_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    },
    { name: "cap-do", label: "Cấp độ", items: LEVEL_ITEMS },
    {
      name: "chu-de",
      label: "Chủ đề",
      items: topics.map((topic) => ({ value: topic.id, label: topic.name })),
    },
  ];

  return (
    <div className="flex flex-wrap gap-3" aria-busy={pending}>
      {filters.map((filter) => {
        const items = [
          { value: ALL, label: `${filter.label}: tất cả` },
          ...filter.items.map((item) => ({
            ...item,
            label: `${filter.label}: ${item.label}`,
          })),
        ];
        return (
          <Select
            key={filter.name}
            items={items}
            value={searchParams.get(filter.name) ?? ALL}
            onValueChange={(value) => setFilter(filter.name, value)}
          >
            <SelectTrigger
              aria-label={`Lọc theo ${filter.label.toLowerCase()}`}
              className="min-w-44"
            >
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
