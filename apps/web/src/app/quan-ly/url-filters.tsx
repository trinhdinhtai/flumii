"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "all";

/** One picker: `name` is its key in the URL. */
export type UrlFilter = { name: string; label: string; items: { value: string; label: string }[] };

/** Filters a list through the page's URL, one picker per field, and says how many are left. */
export function UrlFilters({ filters, count }: { filters: UrlFilter[]; count: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const filtered = filters.some((filter) => searchParams.has(filter.name));

  function show(next: URLSearchParams) {
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname);
    });
  }

  function setFilter(name: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === ALL) next.delete(name);
    else next.set(name, value);
    show(next);
  }

  function clear() {
    const next = new URLSearchParams(searchParams);
    for (const filter of filters) next.delete(filter.name);
    show(next);
  }

  return (
    <div
      className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap"
      aria-busy={pending}
    >
      {filters.map((filter) => {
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
            <SelectTrigger
              aria-label={`Lọc theo ${filter.label.toLowerCase()}`}
              className="w-full min-w-0 bg-card sm:w-auto sm:min-w-40"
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
      {filtered && (
        <Button variant="ghost" onClick={clear} className="justify-self-start">
          <X />
          Bỏ lọc
        </Button>
      )}
      <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums max-sm:col-span-2 sm:ml-auto">
        {count}
      </p>
    </div>
  );
}
