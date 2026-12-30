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
import { DIRECTIONS, LEVELS, type Direction, type Level, type Topic } from "@flumii/core";
import { isLevel } from "@/app/quan-ly/bai-doc/labels";
import { savePreferencesAction } from "@/app/hoc/luyen-dich/actions";
import { DIRECTION_LABELS, directionFromSlug, directionSlug } from "@/app/hoc/luyen-dich/labels";

const ALL = "all";

type Filter = {
  name: string;
  label: string;
  value: string;
  items: { value: string; label: string }[];
};

/**
 * Picks the direction, level and Topic of the Passage list through the
 * page's URL. Direction and level are also remembered for next time.
 */
export function PracticeFilters({
  direction,
  level,
  topicId,
  topics,
}: {
  direction: Direction;
  level: Level;
  topicId: string | undefined;
  topics: Topic[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function choose(name: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    next.set("chieu", directionSlug(direction));
    next.set("cap-do", level);
    if (!value || value === ALL) next.delete(name);
    else next.set(name, value);
    startTransition(async () => {
      if (name !== "chu-de") {
        const chosenDirection = name === "chieu" ? (directionFromSlug(value) ?? direction) : direction;
        const chosenLevel = name === "cap-do" && isLevel(value) ? value : level;
        await savePreferencesAction(chosenDirection, chosenLevel);
      }
      router.replace(`${pathname}?${next}`);
    });
  }

  const filters: Filter[] = [
    {
      name: "chieu",
      label: "Chiều dịch",
      value: directionSlug(direction),
      items: DIRECTIONS.map((d) => ({ value: directionSlug(d), label: DIRECTION_LABELS[d] })),
    },
    {
      name: "cap-do",
      label: "Trình độ",
      value: level,
      items: LEVELS.map((l) => ({ value: l, label: `Trình độ ${l}` })),
    },
    {
      name: "chu-de",
      label: "Chủ đề",
      value: topicId ?? ALL,
      items: [
        { value: ALL, label: "Mọi chủ đề" },
        ...topics.map((topic) => ({ value: topic.id, label: topic.name })),
      ],
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy={pending}>
      {filters.map((filter) => (
        <Select
          key={filter.name}
          items={filter.items}
          value={filter.value}
          onValueChange={(value) => choose(filter.name, value)}
        >
          <SelectTrigger
            aria-label={filter.label}
            className={
              filter.name === "chu-de" ? "col-span-2 w-full sm:col-span-1" : "w-full"
            }
          >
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
