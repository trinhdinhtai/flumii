import { describe, expect, it } from "vitest";
import {
  MAX_WORD_LISTS,
  SavedListError,
  WordListLimitError,
  WordListNameError,
  WordListNotFoundError,
  WordNotFoundError,
} from ".";
import { createTestCore, deckFile as deck } from "./testing";

const now = new Date("2026-12-06T01:00:00Z");

async function setup() {
  const test = await createTestCore({ now });
  await test.importDecks(deck("hop-hanh", ["agenda", "minutes", "memo"]));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));

  /** The id of the Library Word `term`. */
  async function wordId(term: string) {
    const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;
    return words.find((w) => w.term === term)!.id;
  }

  /** The names of the Learner's Word Lists, as listed. */
  async function listNames(learnerId = learner.id) {
    return (await test.core.wordLists(learnerId)).map((l) => l.name);
  }

  return { ...test, learner, wordId, listNames };
}

describe("Word Lists", () => {
  it('gives every Learner a "Đã lưu" list from the start', async () => {
    const { core, learner } = await setup();

    expect(await core.wordLists(learner.id)).toMatchObject([
      { name: "Đã lưu", saved: true, wordCount: 0 },
    ]);
  });

  it("lists the Learner's own lists after Đã lưu, as created, with tidied names", async () => {
    const { core, learner, listNames } = await setup();

    await core.createWordList(learner.id, "  Công   việc ");
    await core.createWordList(learner.id, "Du lịch");

    expect(await listNames()).toEqual(["Đã lưu", "Công việc", "Du lịch"]);
  });

  it("refuses a list without a name", async () => {
    const { core, learner } = await setup();

    await expect(core.createWordList(learner.id, "   ")).rejects.toThrow(
      WordListNameError,
    );
  });

  it(`refuses a list past the ${MAX_WORD_LISTS} a Learner may make`, async () => {
    const { core, learner, listNames } = await setup();
    for (let i = 1; i <= MAX_WORD_LISTS; i++) {
      await core.createWordList(learner.id, `Danh sách ${i}`);
    }

    await expect(core.createWordList(learner.id, "Thêm nữa")).rejects.toThrow(
      WordListLimitError,
    );
    expect(await listNames()).toHaveLength(MAX_WORD_LISTS + 1);
  });

  describe("saving Words", () => {
    it("saves to Đã lưu unless told a list, newest first", async () => {
      const { core, learner, wordId } = await setup();
      const [saved] = await core.wordLists(learner.id);

      await core.saveWord(learner.id, await wordId("agenda"));
      await core.saveWord(learner.id, await wordId("memo"), saved.id);

      const list = await core.wordList(learner.id, saved.id);
      expect(list).toMatchObject({ name: "Đã lưu", saved: true });
      expect(list!.words.map((w) => w.term)).toEqual(["memo", "agenda"]);
    });

    it("keeps one Word once per list, but in as many lists as wanted", async () => {
      const { core, learner, wordId } = await setup();
      const work = await core.createWordList(learner.id, "Công việc");
      const agenda = await wordId("agenda");

      await core.saveWord(learner.id, agenda);
      await core.saveWord(learner.id, agenda);
      await core.saveWord(learner.id, agenda, work);

      expect(
        (await core.wordLists(learner.id)).map((l) => [l.name, l.wordCount]),
      ).toEqual([
        ["Đã lưu", 1],
        ["Công việc", 1],
      ]);
      expect(await core.listsHoldingWords(learner.id, [agenda])).toEqual({
        [agenda]: [(await core.wordLists(learner.id))[0].id, work],
      });
    });

    it("shows which saved Words the Learner has learned", async () => {
      const { core, learner, wordId } = await setup();
      const [agenda, memo] = [await wordId("agenda"), await wordId("memo")];
      await core.markWordKnown(learner.id, agenda);

      await core.saveWord(learner.id, agenda);
      await core.saveWord(learner.id, memo);

      const [saved] = await core.wordLists(learner.id);
      const list = await core.wordList(learner.id, saved.id);
      expect(list!.words.map((w) => [w.term, w.learned])).toEqual([
        ["memo", false],
        ["agenda", true],
      ]);
    });

    it("counts each list's Words and how many of them the Learner has learned", async () => {
      const { core, learner, wordId } = await setup();
      const work = await core.createWordList(learner.id, "Công việc");
      const [agenda, memo] = [await wordId("agenda"), await wordId("memo")];
      await core.markWordKnown(learner.id, agenda);

      await core.saveWord(learner.id, agenda);
      await core.saveWord(learner.id, memo);
      await core.saveWord(learner.id, memo, work);

      expect(await core.wordLists(learner.id)).toMatchObject([
        { name: "Đã lưu", wordCount: 2, learnedCount: 1 },
        { name: "Công việc", wordCount: 1, learnedCount: 0 },
      ]);
    });

    it("takes a Word out of one list and leaves its Card and other lists alone", async () => {
      const { core, learner, wordId } = await setup();
      const work = await core.createWordList(learner.id, "Công việc");
      const agenda = await wordId("agenda");
      await core.markWordKnown(learner.id, agenda);
      await core.saveWord(learner.id, agenda);
      await core.saveWord(learner.id, agenda, work);

      await core.removeWordFromList(learner.id, work, agenda);

      expect((await core.wordList(learner.id, work))!.words).toEqual([]);
      const [saved] = await core.wordLists(learner.id);
      expect((await core.wordList(learner.id, saved.id))!.words).toMatchObject([
        { term: "agenda", learned: true },
      ]);
      expect(await core.reviewHistory(learner.id, agenda)).toHaveLength(1);
    });

    it("saves into a new list, or into Đã lưu once the Learner has all their lists", async () => {
      const { core, learner, wordId, listNames } = await setup();
      const agenda = await wordId("agenda");

      const first = await core.saveWordToNewList(learner.id, agenda, "Công việc");
      for (let i = 2; i <= MAX_WORD_LISTS; i++) {
        await core.createWordList(learner.id, `Danh sách ${i}`);
      }
      const memo = await wordId("memo");
      const full = await core.saveWordToNewList(learner.id, memo, "Thêm nữa");

      const [saved] = await core.wordLists(learner.id);
      expect(first).toEqual({ listId: expect.any(String), fellBack: false });
      expect((await core.wordList(learner.id, first.listId))!.name).toBe("Công việc");
      expect(full).toEqual({ listId: saved.id, fellBack: true });
      expect((await core.wordList(learner.id, saved.id))!.words).toMatchObject([
        { term: "memo" },
      ]);
      expect(await listNames()).not.toContain("Thêm nữa");
    });

    it("saves to Đã lưu once the Learner has all their lists, whatever name is given", async () => {
      const { core, learner, wordId } = await setup();
      for (let i = 1; i <= MAX_WORD_LISTS; i++) {
        await core.createWordList(learner.id, `Danh sách ${i}`);
      }

      const result = await core.saveWordToNewList(learner.id, await wordId("memo"), "  ");

      const [saved] = await core.wordLists(learner.id);
      expect(result).toEqual({ listId: saved.id, fellBack: true });
    });

    it("refuses a Word that is not in the library, and makes no list for it", async () => {
      const { core, learner, listNames } = await setup();

      await expect(core.saveWord(learner.id, "not-a-word")).rejects.toThrow(WordNotFoundError);
      await expect(
        core.saveWordToNewList(learner.id, "00000000-0000-4000-8000-000000000000", "Mới"),
      ).rejects.toThrow(WordNotFoundError);
      expect(await listNames()).toEqual(["Đã lưu"]);
    });
  });

  describe("copying Words to another list", () => {
    it("adds the Words the other list lacks, in their order, and counts them", async () => {
      const { core, learner, wordId } = await setup();
      const [saved] = await core.wordLists(learner.id);
      const work = await core.createWordList(learner.id, "Công việc");
      await core.saveWord(learner.id, await wordId("agenda"));
      await core.saveWord(learner.id, await wordId("minutes"));
      await core.saveWord(learner.id, await wordId("memo"));
      await core.saveWord(learner.id, await wordId("minutes"), work);

      const added = await core.copyWordsToList(learner.id, saved.id, work);

      expect(added).toBe(2);
      const terms = (await core.wordList(learner.id, work))!.words.map((w) => w.term);
      expect(terms).toEqual(["memo", "agenda", "minutes"]);
      expect((await core.wordList(learner.id, saved.id))!.words).toHaveLength(3);
    });

    it("adds nothing to the list itself", async () => {
      const { core, learner, wordId } = await setup();
      const [saved] = await core.wordLists(learner.id);
      await core.saveWord(learner.id, await wordId("agenda"));

      expect(await core.copyWordsToList(learner.id, saved.id, saved.id)).toBe(0);
    });

    it("refuses a list that is not the Learner's", async () => {
      const { core, learner, signUp, wordId } = await setup();
      const other = await core.ensureLearner(await signUp("minh@example.com"));
      const [saved] = await core.wordLists(learner.id);
      const theirs = await core.createWordList(other.id, "Của Minh");
      await core.saveWord(other.id, await wordId("agenda"), theirs);

      await expect(core.copyWordsToList(learner.id, theirs, saved.id)).rejects.toThrow(
        WordListNotFoundError,
      );
      await expect(core.copyWordsToList(learner.id, saved.id, theirs)).rejects.toThrow(
        WordListNotFoundError,
      );
    });
  });

  describe("renaming and deleting", () => {
    it("renames a list", async () => {
      const { core, learner, listNames } = await setup();
      const list = await core.createWordList(learner.id, "Cong viec");

      await core.renameWordList(learner.id, list, " Công việc ");

      expect(await listNames()).toEqual(["Đã lưu", "Công việc"]);
    });

    it("deletes a list, and its Words' Cards stay", async () => {
      const { core, learner, wordId, listNames } = await setup();
      const list = await core.createWordList(learner.id, "Công việc");
      const agenda = await wordId("agenda");
      await core.markWordKnown(learner.id, agenda);
      await core.saveWord(learner.id, agenda, list);

      await core.deleteWordList(learner.id, list);

      expect(await listNames()).toEqual(["Đã lưu"]);
      expect(await core.wordList(learner.id, list)).toBeNull();
      expect(await core.reviewHistory(learner.id, agenda)).toHaveLength(1);
    });

    it("never renames or deletes Đã lưu", async () => {
      const { core, learner, listNames } = await setup();
      const [saved] = await core.wordLists(learner.id);

      await expect(core.renameWordList(learner.id, saved.id, "Khác")).rejects.toThrow(
        SavedListError,
      );
      await expect(core.deleteWordList(learner.id, saved.id)).rejects.toThrow(
        SavedListError,
      );
      expect(await listNames()).toEqual(["Đã lưu"]);
    });

    it("frees a place for a new list once one is deleted", async () => {
      const { core, learner } = await setup();
      const lists = [];
      for (let i = 1; i <= MAX_WORD_LISTS; i++) {
        lists.push(await core.createWordList(learner.id, `Danh sách ${i}`));
      }

      await core.deleteWordList(learner.id, lists[0]);

      await expect(core.createWordList(learner.id, "Mới")).resolves.toEqual(
        expect.any(String),
      );
    });
  });

  describe("ownership", () => {
    it("keeps a Learner's lists from every other Learner", async () => {
      const { core, learner, signUp, wordId, listNames } = await setup();
      const other = await core.ensureLearner(await signUp("minh@example.com"));
      const list = await core.createWordList(learner.id, "Công việc");
      const agenda = await wordId("agenda");
      await core.saveWord(learner.id, agenda, list);

      expect(await listNames(other.id)).toEqual(["Đã lưu"]);
      expect(await core.wordList(other.id, list)).toBeNull();
      expect(await core.listsHoldingWords(other.id, [agenda])).toEqual({});
      await expect(core.saveWord(other.id, await wordId("memo"), list)).rejects.toThrow(
        WordListNotFoundError,
      );
      await expect(core.removeWordFromList(other.id, list, agenda)).rejects.toThrow(
        WordListNotFoundError,
      );
      await expect(core.renameWordList(other.id, list, "Của tôi")).rejects.toThrow(
        WordListNotFoundError,
      );
      await expect(core.deleteWordList(other.id, list)).rejects.toThrow(
        WordListNotFoundError,
      );

      const mine = await core.wordList(learner.id, list);
      expect(mine).toMatchObject({ name: "Công việc", words: [{ term: "agenda" }] });
    });

    it("has no list for an id that is not a list's", async () => {
      const { core, learner } = await setup();

      expect(await core.wordList(learner.id, "da-luu")).toBeNull();
    });
  });
});
