"use client";

import { WRITING_TYPE_ICONS } from "@/app/hoc/luyen-viet/type-icons";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FadeScrollArea } from "@/components/fade-scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WRITING_LEVELS, WRITING_TYPES, type WritingLevel, type WritingTypeKey } from "@flumii/core";
import { WRITING_FILTER_COOKIES } from "@/app/hoc/luyen-viet/labels";
import { cn } from "@/lib/utils";

const MODES = WRITING_TYPES.map((type) => ({ value: type.key as WritingTypeKey, label: type.name }));

const LEVELS = WRITING_LEVELS.map((level) => ({ value: level, label: `Trình độ ${level}` }));

/** The list's one transition, so picking a mode or a level dims the list it changes. */
const ChoiceTransition = createContext<ReturnType<typeof useTransition> | null>(null);

/** Holds the transition the mode and level pickers below it share with the list. */
export function WritingChoices({ children }: { children: ReactNode }) {
  const transition = useTransition();
  return <ChoiceTransition value={transition}>{children}</ChoiceTransition>;
}

/** The list the pickers change: dimmed, and busy for screen readers, until the new one is in. */
export function ChoiceResults({ children }: { children: ReactNode }) {
  const [pending] = useContext(ChoiceTransition) ?? [false];
  return (
    <div
      aria-busy={pending}
      className={cn("flex flex-col gap-6 transition-opacity duration-200", pending && "opacity-50")}
    >
      {children}
    </div>
  );
}

/**
 * Sets the search param `name` of the page's URL, and keeps it as the
 * Learner's last choice; the default mode or level leaves the URL plain.
 */
function useChoose() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const own = useTransition();
  const [pending, startTransition] = useContext(ChoiceTransition) ?? own;

  function choose(name: keyof typeof WRITING_FILTER_COOKIES, value: string) {
    // A year, so the list opens on it the next time too; the page reads it when the URL has none.
    document.cookie = `${WRITING_FILTER_COOKIES[name]}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
    const next = new URLSearchParams(searchParams);
    next.set(name, value);
    const query = next.toString();
    startTransition(() => router.replace(`${pathname}?${query}`, { scroll: false }));
  }

  return { choose, pending, searchParams };
}

/**
 * The practice modes (Writing Types) as a row of choices, one always
 * chosen: the first thing to pick on Luyện viết.
 */
export function ModePicker({
  mode,
  counts,
}: {
  /** The mode shown: the URL's, else the Learner's last, else Dịch câu. */
  mode: WritingTypeKey;
  /** How many prompts each mode has at the chosen level. */
  counts: Record<WritingTypeKey, number>;
}) {
  const { choose, pending } = useChoose();
  const row = useRef<HTMLDivElement>(null);

  // On phones the chosen mode may sit past the edge, say TOEIC or IELTS:
  // bring it into the row's view, sideways only, without moving the page.
  useEffect(() => {
    const viewport = row.current?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
    const chosen = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!viewport || !chosen) return;
    // The viewport is positioned, so offsetLeft is from its start.
    const left = chosen.offsetLeft;
    const right = left + chosen.offsetWidth;
    if (left < viewport.scrollLeft) viewport.scrollLeft = left - 16;
    else if (right > viewport.scrollLeft + viewport.clientWidth)
      viewport.scrollLeft = right - viewport.clientWidth + 16;
  }, [mode]);

  return (
    // On phones the modes scroll sideways rather than wrap, the edge with
    // more past it fading.
    <FadeScrollArea orientation="horizontal" aria-busy={pending} className="-mx-4 sm:mx-0">
      {/* The row's rule, inside the scroller: the chosen tab's underline sits on
          it without spilling below, which would scroll the row up and down. */}
      <div ref={row} className="mx-4 w-fit min-w-[calc(100%-2rem)] border-b border-foreground/10 sm:mx-0 sm:min-w-full">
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
              // Tabs: the chosen mode underlined in amber, on the row's own rule.
              className="-mb-px h-11 shrink-0 rounded-none border-b-2 border-transparent px-3 text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:border-primary aria-pressed:bg-transparent aria-pressed:text-foreground"
            >
              <Icon aria-hidden />
              {item.label}
              <span className="font-normal tabular-nums">
                <span className="sr-only">, </span>
                {count}
                <span className="sr-only">{item.value === "dich-cau" ? " câu" : " đề"}</span>
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      </div>
    </FadeScrollArea>
  );
}

/** The level of the chosen mode's prompts, beside the list's heading. */
export function LevelFilter({ level }: { level: WritingLevel }) {
  const { choose, pending } = useChoose();
  return (
    <Select
      items={LEVELS}
      value={level}
      onValueChange={(value) => value && choose("trinh-do", value)}
    >
      <SelectTrigger aria-label="Lọc theo trình độ" aria-busy={pending} className="w-40 max-sm:data-[size=default]:h-11 sm:w-44">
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
