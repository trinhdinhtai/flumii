import { describe, expect, it } from "vitest";
import {
  BlankTitleError,
  CourseHasDecksError,
  DeckTopicTakenError,
  LevelNotOnScaleError,
  NotOperatorError,
} from ".";
import { createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

async function withOperator() {
  const test = await createTestCore({ now });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  return { ...test, operator: await test.core.asOperator(userId) };
}

describe("Operator editing Courses", () => {
  it("is refused to a Learner, who has no Course actions", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
    expect(core).not.toHaveProperty("createCourse");
    expect(core).not.toHaveProperty("editCourse");
  });

  it("creates a Course Learners see, with an unaccented slug from its title", async () => {
    const { core, operator } = await withOperator();

    const course = await operator.createCourse({
      title: "  Mở rộng –  Nâng cao ",
      levelScale: "cefr",
    });

    expect(course).toEqual({
      slug: "mo-rong-nang-cao",
      title: "Mở rộng – Nâng cao",
      levelScale: "cefr",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
    });
    expect(await core.listCourses()).toEqual([course]);
  });

  it("gives Courses with the same title different slugs", async () => {
    const { operator } = await withOperator();

    const first = await operator.createCourse({ title: "IELTS", levelScale: "ielts" });
    const second = await operator.createCourse({ title: "IELTS", levelScale: "ielts" });

    expect([first.slug, second.slug]).toEqual(["ielts", "ielts-2"]);
  });

  it("never gives a Course a slug the Operator pages use", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Mới", levelScale: "cefr" });

    expect(course.slug).toBe("moi-2");
  });

  it("never gives a Course the slug of the Learner's own lists", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Sổ tay", levelScale: "cefr" });

    expect(course.slug).toBe("so-tay-2");
  });

  it("never gives a Course the old slug of the Learner's own lists", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Của tôi", levelScale: "cefr" });

    expect(course.slug).toBe("cua-toi-2");
  });

  it("never gives a Course the slug of Ôn tập", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Ôn tập", levelScale: "cefr" });

    expect(course.slug).toBe("on-tap-2");
  });

  it("never gives a Course the slug of Từ điển", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Từ điển", levelScale: "cefr" });

    expect(course.slug).toBe("tu-dien-2");
  });

  it("makes a slug for a title with no letters", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "★", levelScale: "cefr" });

    expect(course.slug).toBe("khoa-hoc");
  });

  it("refuses a Course with a blank title", async () => {
    const { core, operator } = await withOperator();

    await expect(
      operator.createCourse({ title: "   ", levelScale: "cefr" }),
    ).rejects.toThrow(BlankTitleError);
    expect(await core.listCourses()).toEqual([]);
  });

  it("renames a Course and keeps its slug", async () => {
    const { core, operator } = await withOperator();
    await operator.createCourse({ title: "TOEIC", levelScale: "toeic" });

    await operator.editCourse("toeic", { title: "TOEIC Listening & Reading", levelScale: "toeic" });

    expect(await core.getCourse("toeic")).toMatchObject({
      slug: "toeic",
      title: "TOEIC Listening & Reading",
    });
  });

  it("changes the level scale of a Course with no Decks", async () => {
    const { core, operator } = await withOperator();
    await operator.createCourse({ title: "Học thuật", levelScale: "cefr" });

    await operator.editCourse("hoc-thuat", { title: "Học thuật", levelScale: "ielts" });

    expect(await core.getCourse("hoc-thuat")).toMatchObject({ levelScale: "ielts" });
  });

  it("keeps the level scale of a Course that has Decks", async () => {
    const { core, operator, importDecks } = await withOperator();
    await importDecks(deckFile("hop-hanh"));

    await expect(
      operator.editCourse("toeic", { title: "TOEIC", levelScale: "cefr" }),
    ).rejects.toThrow(CourseHasDecksError);
    expect(await core.getCourse("toeic")).toMatchObject({ levelScale: "toeic" });
  });

  it("refuses a blank title or a missing Course when editing", async () => {
    const { operator } = await withOperator();
    await operator.createCourse({ title: "TOEIC", levelScale: "toeic" });

    await expect(
      operator.editCourse("toeic", { title: " ", levelScale: "toeic" }),
    ).rejects.toThrow(BlankTitleError);
    await expect(
      operator.editCourse("toefl", { title: "TOEFL", levelScale: "toeic" }),
    ).rejects.toThrow('No Course "toefl"');
  });
});

describe("Operator editing Curated Decks", () => {
  const details = { level: "550-784", topicKey: "cong-viec" };

  async function withCourse() {
    const test = await withOperator();
    await test.operator.createCourse({ title: "TOEIC", levelScale: "toeic" });
    return test;
  }

  it("is refused to a Learner, who has no Deck actions", async () => {
    const { core } = await createTestCore({ now });

    for (const action of [
      "createDraftDeck",
      "editCuratedDeck",
      "publishCuratedDeck",
      "hideCuratedDeck",
      "deleteDraftDeck",
    ]) {
      expect(core).not.toHaveProperty(action);
    }
  });

  it("creates a draft Deck of a level and Vocabulary Topic in a Course, which Learners do not see", async () => {
    const { core, operator } = await withCourse();

    const slug = await operator.createDraftDeck("toeic", details);

    expect(slug).toBe("550-784-cong-viec");
    expect(await operator.listCuratedDecks({ course: "toeic" })).toEqual([
      {
        slug,
        course: { slug: "toeic", title: "TOEIC", levelScale: "toeic" },
        level: "550-784",
        state: "draft",
        topic: { key: "cong-viec", name: "Công việc" },
        wordCount: 0,
      },
    ]);
    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([]);
    expect(await core.getCuratedDeck(slug)).toBeNull();
  });

  it("gives a Deck a slug no other Deck has", async () => {
    const { operator, importDecks } = await withCourse();
    await importDecks(deckFile("550-784-cong-viec", ["agenda"], { topic: "an-uong" }));

    expect(await operator.createDraftDeck("toeic", details)).toBe(
      "550-784-cong-viec-2",
    );
  });

  it("refuses a Deck with a level off its Course's scale, a Topic not on the Vocabulary Topic list or a missing Course", async () => {
    const { core, operator } = await withCourse();
    // Translation practice Topics are not Vocabulary Topics.
    const [passageTopic] = await core.listTopics();

    await expect(
      operator.createDraftDeck("toeic", { ...details, level: "B1" }),
    ).rejects.toThrow(LevelNotOnScaleError);
    await expect(operator.createDraftDeck("toefl", details)).rejects.toThrow(
      'No Course "toefl"',
    );
    for (const topicKey of ["khong-co", "", passageTopic.id]) {
      await expect(
        operator.createDraftDeck("toeic", { ...details, topicKey }),
      ).rejects.toThrow(`No Vocabulary Topic "${topicKey}"`);
    }
    expect(await operator.listCuratedDecks()).toEqual([]);
  });

  it("has one Deck for each Topic of a level in a Course, whatever its state", async () => {
    const { operator } = await withCourse();
    await operator.createCourse({ title: "IELTS", levelScale: "ielts" });
    await operator.createDraftDeck("toeic", details);

    await expect(operator.createDraftDeck("toeic", details)).rejects.toThrow(
      DeckTopicTakenError,
    );
    await operator.createDraftDeck("toeic", { ...details, level: "785-944" });
    await operator.createDraftDeck("toeic", { ...details, topicKey: "an-uong" });
    await operator.createDraftDeck("ielts", { ...details, level: "5.5-6.5" });
    expect(await operator.listCuratedDecks()).toHaveLength(4);
  });

  it("edits a Deck's level and Vocabulary Topic, keeping its slug", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.editCuratedDeck(slug, details);
    await operator.editCuratedDeck(slug, { level: "785-944", topicKey: "an-uong" });

    const summary = {
      slug: "550-784-cong-viec",
      level: "785-944",
      topic: { key: "an-uong", name: "Ăn uống" },
    };
    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject(summary);
    await operator.publishCuratedDeck(slug);
    expect(await core.listCuratedDecks()).toEqual([
      expect.objectContaining(summary),
    ]);
  });

  it("refuses edits with a level off the scale, a Topic not on the list, the level and Topic of another Deck, or a missing Deck", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.createDraftDeck("toeic", { ...details, topicKey: "an-uong" });

    await expect(
      operator.editCuratedDeck(slug, { ...details, level: "5.5-6.5" }),
    ).rejects.toThrow(LevelNotOnScaleError);
    await expect(
      operator.editCuratedDeck(slug, { ...details, topicKey: "khong-co" }),
    ).rejects.toThrow('No Vocabulary Topic "khong-co"');
    await expect(
      operator.editCuratedDeck(slug, { ...details, topicKey: "an-uong" }),
    ).rejects.toThrow(DeckTopicTakenError);
    await expect(
      operator.editCuratedDeck("no-such-deck", details),
    ).rejects.toThrow('No Curated Deck "no-such-deck"');
    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject({
      topic: { key: "cong-viec" },
    });
  });

  it("publishes a draft Deck for Learners", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.publishCuratedDeck(slug);

    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([
      expect.objectContaining({ slug, state: "published" }),
    ]);
    expect(await core.getCuratedDeck(slug)).not.toBeNull();
  });

  it("hides a published Deck from its Course, and publishes it again", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.publishCuratedDeck(slug);

    await operator.hideCuratedDeck(slug);

    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([]);
    expect(await core.getCuratedDeck(slug)).toBeNull();
    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject({
      state: "hidden",
    });

    await operator.publishCuratedDeck(slug);

    expect(await core.getCuratedDeck(slug)).not.toBeNull();
  });

  it("does not hide a draft Deck", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await expect(operator.hideCuratedDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is draft`,
    );
  });

  it("deletes a draft Deck and leaves other Decks as they are", async () => {
    const { operator, importDecks } = await withCourse();
    await importDecks(deckFile("hop-hanh", ["agenda"], { topic: "an-uong" }));
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.deleteDraftDeck(slug);

    expect(await operator.getCuratedDeckSummary(slug)).toBeNull();
    expect(await operator.listCuratedDecks()).toEqual([
      expect.objectContaining({ slug: "hop-hanh", wordCount: 1 }),
    ]);
  });

  it("does not delete a Deck that was published", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.publishCuratedDeck(slug);

    await expect(operator.deleteDraftDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is published, not draft`,
    );
    await operator.hideCuratedDeck(slug);
    await expect(operator.deleteDraftDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is hidden, not draft`,
    );
    expect(await operator.getCuratedDeckSummary(slug)).not.toBeNull();
  });

  it("does nothing when the draft Deck is already deleted", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.deleteDraftDeck(slug);

    await expect(operator.deleteDraftDeck(slug)).resolves.toBeUndefined();
  });
});
