/** A Curated Deck as far as how much of it is learned goes. */
type DeckSize = { slug: string; wordCount: number };

/**
 * How far the Learner has got in some Curated Decks, a level's or a
 * Course's: their Words and Topics, and how many of each are learned.
 * `learned` is the Words learned by Deck slug, a Word counting once it is
 * the Learner's Card from anywhere.
 */
export function deckProgress(decks: readonly DeckSize[], learned: Record<string, number>) {
  return {
    wordCount: decks.reduce((sum, d) => sum + d.wordCount, 0),
    learnedCount: decks.reduce((sum, d) => sum + (learned[d.slug] ?? 0), 0),
    topicCount: decks.length,
    /** Topics whose Deck has Words and every one of them learned. */
    doneCount: decks.filter((d) => d.wordCount > 0 && (learned[d.slug] ?? 0) >= d.wordCount)
      .length,
  };
}
