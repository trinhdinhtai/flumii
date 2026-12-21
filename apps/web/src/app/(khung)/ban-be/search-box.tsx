"use client";

import { debounce, parseAsString, useQueryState } from "nuqs";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

/** How long after the last keystroke the search runs. */
const DEBOUNCE_MS = 300;

/** The address as the box changes it: the page searches on the server. */
const OPTIONS = { shallow: false, scroll: false } as const;

/**
 * A name box of the Bạn bè page. What the Learner types is the `q` of the
 * address: the box shows it at once, and the address follows once they stop
 * typing, so the page searches it and a reload or Back keeps it. A new term
 * starts again from the first `trang`.
 */
export function SearchBox({ placeholder, label }: { placeholder: string; label: string }) {
  const [query, setQuery] = useQueryState("q", parseAsString.withDefault("").withOptions(OPTIONS));
  const [, setPage] = useQueryState("trang", parseAsString.withOptions(OPTIONS));

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={query}
        onChange={(event) => {
          const term = event.target.value;
          // Cleared, the box empties the address at once.
          const limitUrlUpdates = term ? debounce(DEBOUNCE_MS) : undefined;
          void setQuery(term, { limitUrlUpdates });
          void setPage(null, { limitUrlUpdates });
        }}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        className="h-9 pl-9"
      />
    </div>
  );
}
