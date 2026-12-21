import { describe, expect, it } from "vitest";
import { courseFile, createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Course", () => {
  it("is found by its slug, with its level scale", async () => {
    const { core } = await createTestCore({ now });
    await core.importContent({
      courses: [
        courseFile("toeic", { title: "TOEIC" }),
        courseFile("ielts", { title: "IELTS", levelScale: "ielts" }),
      ],
      decks: [],
    });

    expect(await core.getCourse("ielts")).toEqual({
      slug: "ielts",
      title: "IELTS",
      levelScale: "ielts",
      levels: ["1.0-2.5", "3.0-3.5", "4.0-5.0", "5.5-6.5", "7.0-8.0"],
    });
    expect(await core.getCourse("toefl")).toBeNull();
  });

  describe("Curated Decks", () => {
    async function setup() {
      const test = await createTestCore({ now });
      await test.core.importContent({
        courses: [
          courseFile("toeic"),
          courseFile("ielts", { levelScale: "ielts" }),
        ],
        decks: [
          deckFile("hop-hanh", ["agenda"], { level: "550-784", topic: "cong-viec" }),
          deckFile("email", ["attach"], { level: "225-549", topic: "truyen-thong" }),
          deckFile("cong-so", ["office"], { level: "550-784", topic: "nha-cua" }),
          deckFile("moi-truong", ["climate"], {
            course: "ielts",
            level: "5.5-6.5",
            topic: "thien-nhien",
          }),
        ],
      });
      return test;
    }

    const slugsOf = (decks: { slug: string }[]) => decks.map((d) => d.slug);

    it("are listed for one Course, by Vocabulary Topic", async () => {
      const { core } = await setup();

      expect(slugsOf(await core.listCuratedDecks({ course: "toeic" }))).toEqual([
        "cong-so",
        "hop-hanh",
        "email",
      ]);
      expect(slugsOf(await core.listCuratedDecks({ course: "ielts" }))).toEqual([
        "moi-truong",
      ]);
    });

    it("are filtered by a level on their Course's scale", async () => {
      const { core } = await setup();

      expect(
        slugsOf(await core.listCuratedDecks({ course: "toeic", level: "550-784" })),
      ).toEqual(["cong-so", "hop-hanh"]);
      expect(
        await core.listCuratedDecks({ course: "toeic", level: "6.0-6.5" }),
      ).toEqual([]);
    });

    it("are shown only once published", async () => {
      const { core, signInOperator } = await setup();
      const operator = await signInOperator();

      const draft = await operator.createDraftDeck("toeic", {
        level: "550-784",
        topicKey: "an-uong",
      });
      await operator.hideCuratedDeck("email");

      expect(slugsOf(await core.listCuratedDecks({ course: "toeic" }))).toEqual([
        "cong-so",
        "hop-hanh",
      ]);
      expect(await core.getCuratedDeck(draft)).toBeNull();
      expect(await core.getCuratedDeck("email")).toBeNull();
    });
  });

  describe("Words learned in a Curated Deck", () => {
    async function setup() {
      const test = await createTestCore({ now });
      await test.importDecks(
        deckFile("hop-hanh", ["agenda", "minutes"]),
        deckFile("cong-so", ["office", "agenda", "desk"]),
      );
      const signIn = async (email: string) =>
        test.core.ensureLearner(await test.signUp(email));

      /** Gives the Learner Cards for the first `count` Words of `deck`. */
      async function learn(learnerId: string, deck: string, count: number) {
        const { words } = (await test.core.learnSession(learnerId, deck))!;
        await test.core.finishLesson(
          learnerId,
          words.slice(0, count).map((w) => ({ wordId: w.id, missed: false })),
        );
      }

      /** The terms of `deck` the Learner has Cards for, in Deck order. */
      async function learnedTerms(learnerId: string, deck: string) {
        const learned = new Set(await test.core.learnedWordIds(learnerId, deck));
        const { words } = (await test.core.getCuratedDeck(deck))!;
        return words.filter((w) => learned.has(w.id)).map((w) => w.term);
      }

      return { ...test, signIn, learn, learnedTerms };
    }

    it("are the Words the Learner has Cards for", async () => {
      const { signIn, learn, learnedTerms } = await setup();
      const lan = await signIn("lan@example.com");

      await learn(lan.id, "cong-so", 2);

      expect(await learnedTerms(lan.id, "cong-so")).toEqual(["office", "agenda"]);
    });

    it("include a Word learned through another Deck", async () => {
      const { signIn, learn, learnedTerms } = await setup();
      const lan = await signIn("lan@example.com");

      await learn(lan.id, "hop-hanh", 1);

      expect(await learnedTerms(lan.id, "cong-so")).toEqual(["agenda"]);
    });

    it("count only the Learner's own Cards", async () => {
      const { signIn, learn, learnedTerms } = await setup();
      const lan = await signIn("lan@example.com");
      const minh = await signIn("minh@example.com");

      await learn(lan.id, "cong-so", 3);

      expect(await learnedTerms(minh.id, "cong-so")).toEqual([]);
    });

    it("are none in a Deck that is not published", async () => {
      const { core, signIn, learn, signInOperator } = await setup();
      const lan = await signIn("lan@example.com");
      await learn(lan.id, "cong-so", 2);

      await (await signInOperator()).hideCuratedDeck("cong-so");

      expect(await core.learnedWordIds(lan.id, "cong-so")).toEqual([]);
    });

    it("are counted for each published Deck of a Course and level at once", async () => {
      const { core, signIn, learn, signInOperator } = await setup();
      const lan = await signIn("lan@example.com");
      await learn(lan.id, "hop-hanh", 2);
      await signInOperator().then((op) =>
        op.createDraftDeck("toeic", { level: "550-784", topicKey: "an-uong" }),
      );

      expect(
        await core.learnedWordCounts(lan.id, { course: "toeic", level: "550-784" }),
      ).toEqual({ "hop-hanh": 2, "cong-so": 1 });
      expect(
        await core.learnedWordCounts(lan.id, { course: "toeic", level: "120-224" }),
      ).toEqual({});
    });
  });
});
