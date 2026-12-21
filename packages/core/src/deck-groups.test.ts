import { describe, expect, it } from "vitest";
import type { VocabularyTopicKey } from ".";
import { createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T01:00:00Z");

/** The TOEIC Course with published Decks, each `[slug, level, Topic]`. */
async function setup(decks: [string, string, VocabularyTopicKey][]) {
  const test = await createTestCore({ now });
  await test.importDecks(
    ...decks.map(([slug, level, topic]) =>
      deckFile(slug, ["agenda"], { level, topic }),
    ),
  );

  /** The Course's groups, as Topic names and Deck slugs. */
  async function groups(level?: string) {
    const result = await test.core.curatedDeckGroups({ course: "toeic", level });
    return result.map((g) => [g.topic.name, g.decks.map((d) => d.slug)]);
  }
  return { ...test, groups };
}

describe("Curated Decks of a Course grouped by Vocabulary Topic", () => {
  it("groups Decks by Topic in the order of the list, each Topic's easiest level first", async () => {
    const { groups } = await setup([
      ["cong-viec-b1", "550-784", "cong-viec"],
      ["giao-duc-a1", "120-224", "giao-duc"],
      ["cong-viec-a1", "120-224", "cong-viec"],
      ["tien-bac-a2", "225-549", "kinh-te"],
      ["cong-viec-a2", "225-549", "cong-viec"],
    ]);

    // Kinh tế comes before Giáo dục on the list, though not by name.
    expect(await groups()).toEqual([
      ["Kinh tế & Tiền bạc", ["tien-bac-a2"]],
      ["Giáo dục", ["giao-duc-a1"]],
      ["Công việc", ["cong-viec-a1", "cong-viec-a2", "cong-viec-b1"]],
    ]);
  });

  it("has only the Decks of one level, leaving out Topics with none of it", async () => {
    const { groups } = await setup([
      ["cong-viec-b1", "550-784", "cong-viec"],
      ["cong-viec-a1", "120-224", "cong-viec"],
      ["giao-duc-a1", "120-224", "giao-duc"],
    ]);

    expect(await groups("550-784")).toEqual([["Công việc", ["cong-viec-b1"]]]);
    expect(await groups("945-990")).toEqual([]);
  });

  it("leaves out Decks Learners don't see", async () => {
    const { signInOperator, groups } = await setup([
      ["cong-viec-a1", "120-224", "cong-viec"],
      ["giao-duc-a1", "120-224", "giao-duc"],
    ]);
    const operator = await signInOperator();
    await operator.hideCuratedDeck("giao-duc-a1");
    await operator.createDraftDeck("toeic", { level: "120-224", topicKey: "an-uong" });

    expect(await groups()).toEqual([["Công việc", ["cong-viec-a1"]]]);
  });

  it("has no groups for a Course with no published Deck, or no such Course", async () => {
    const { core, groups } = await setup([]);

    expect(await groups()).toEqual([]);
    expect(await core.curatedDeckGroups({ course: "khong-co" })).toEqual([]);
  });
});
