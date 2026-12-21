import { core } from "@/server/core";
import { learnPath, practicePath } from "@/app/tu-vung-labels";
import type { SidebarDeck } from "@/app/tu-vung/deck-sidebar";

/**
 * A level's Curated Decks as the Deck sidebar and sheet list them, each
 * marked done once the Learner has learned every Word of it.
 */
export async function levelDecks(
  learnerId: string,
  level: { course: string; level: string },
): Promise<SidebarDeck[]> {
  const [decks, learned] = await Promise.all([
    core.listCuratedDecks(level),
    core.learnedWordCounts(learnerId, level),
  ]);
  return decks.map((d) => {
    const count = Math.min(learned[d.slug] ?? 0, d.wordCount);
    const done = d.wordCount > 0 && count >= d.wordCount;
    return {
      topic: d.topic.key,
      name: d.topic.name,
      learned: count,
      total: d.wordCount,
      done,
      href: done ? practicePath(d) : learnPath(d),
    };
  });
}
