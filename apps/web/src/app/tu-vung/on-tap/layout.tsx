import type { ReactNode } from "react";
import { RoundXpProvider } from "./round-xp";

/**
 * Holds the round above the page: Ôn luôn changes the page's address, which
 * starts the page over, while the lá earned so far must stay.
 */
export default function ReviewLayout({ children }: { children: ReactNode }) {
  return <RoundXpProvider>{children}</RoundXpProvider>;
}
