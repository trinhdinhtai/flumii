"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { XpEarned } from "@/components/xp-earned";

type RunXp = { xp: number; setXp: (xp: number) => void };

const RunXpContext = createContext<RunXp | null>(null);

/**
 * Keeps the lá finishing the run earned, from the submission of its last
 * Sentence to the screen shown once the page refreshes. That screen is
 * rendered on the server, so the form cannot hand it the lá as a prop;
 * client state above both outlives the refresh.
 */
export function RunXpProvider({ children }: { children: ReactNode }) {
  const [xp, setXp] = useState(0);
  return <RunXpContext value={{ xp, setXp }}>{children}</RunXpContext>;
}

export function useRunXp(): RunXp {
  const runXp = use(RunXpContext);
  if (!runXp) throw new Error("useRunXp needs a RunXpProvider");
  return runXp;
}

/** "+N lá" for the run finished just now; nothing when it was finished before this visit. */
export function RunXpEarned() {
  return <XpEarned xp={useRunXp().xp} />;
}
