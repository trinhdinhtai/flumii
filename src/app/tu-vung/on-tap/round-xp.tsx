"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { Leaf } from "lucide-react";

type RoundXpContext = {
  /** The lá earned by each Rating of this round, latest last. */
  earned: number[];
  /** Counts the lá a Rating just earned. */
  rated(xp: number): void;
  /** Takes back the lá of the latest Rating, once it is undone. */
  undone(): void;
};

const RoundXpContext = createContext<RoundXpContext | null>(null);

/**
 * The lá earned in this round of Daily Review: from opening the page until
 * leaving it. It lives above the Card, so it lasts as the page refreshes
 * after each Rating.
 */
export function RoundXpProvider({ children }: { children: ReactNode }) {
  const [earned, setEarned] = useState<number[]>([]);
  return (
    <RoundXpContext
      value={{
        earned,
        rated: (xp) => setEarned((e) => [...e, xp]),
        // A Rating made before this round is not counted here: nothing to take back.
        undone: () => setEarned((e) => e.slice(0, -1)),
      }}
    >
      {children}
    </RoundXpContext>
  );
}

export function useRoundXp() {
  const round = use(RoundXpContext);
  if (!round) throw new Error("useRoundXp needs a RoundXpProvider");
  return round;
}

/** "+N lá" for the round, on its summary; nothing when the round earned none. */
export function RoundXp() {
  const total = useRoundXp().earned.reduce((sum, xp) => sum + xp, 0);
  if (total === 0) return null;
  return (
    <p className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary tabular-nums">
      <Leaf aria-hidden className="size-4" />+{total} lá
    </p>
  );
}
