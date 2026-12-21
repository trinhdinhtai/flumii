import { describe, expect, it } from "vitest";
import { deckProgress } from "./deck-progress";

describe("deckProgress", () => {
  it("adds up the Words and the Words learned of the Decks", () => {
    const decks = [
      { slug: "an-uong", wordCount: 20 },
      { slug: "cong-viec", wordCount: 30 },
    ];
    expect(deckProgress(decks, { "an-uong": 5, "cong-viec": 12 })).toMatchObject({
      wordCount: 50,
      learnedCount: 17,
      topicCount: 2,
    });
  });

  it("counts a Topic done once every Word of its Deck is learned, and never an empty one", () => {
    const decks = [
      { slug: "an-uong", wordCount: 20 },
      { slug: "cong-viec", wordCount: 30 },
      { slug: "du-lich", wordCount: 0 },
      { slug: "gia-dinh", wordCount: 10 },
    ];
    const learned = { "an-uong": 20, "cong-viec": 29, "gia-dinh": 10 };
    expect(deckProgress(decks, learned).doneCount).toBe(2);
  });
});
