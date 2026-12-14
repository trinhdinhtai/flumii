import { describe, expect, it } from "vitest";
import {
  BlankTitleError,
  DictationCollectionHasLessonsError,
  DuplicateDictationCollectionError,
  NotOperatorError,
} from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-12-09T08:00:00Z");

describe("Dictation Collection", () => {
  it("starts with the fourteen launch Collections in order, each with an unaccented slug", async () => {
    const { operator } = await withOperator();

    const collections = await operator.listDictationCollections();

    expect(collections.map(({ slug, name, lessonCount }) => ({ slug, name, lessonCount }))).toEqual([
      { slug: "truyen-ngan", name: "Đoạn văn ngắn", lessonCount: 0 },
      { slug: "hoi-thoai", name: "Hội thoại", lessonCount: 0 },
      { slug: "truyen-thieu-nhi", name: "Truyện thiếu nhi", lessonCount: 0 },
      { slug: "toeic", name: "Luyện nghe kiểu TOEIC", lessonCount: 0 },
      { slug: "ielts", name: "Luyện nghe kiểu IELTS", lessonCount: 0 },
      { slug: "video-ngau-nhien", name: "Video ngẫu nhiên", lessonCount: 0 },
      { slug: "tin-tuc", name: "Tin tức", lessonCount: 0 },
      { slug: "ted", name: "TED", lessonCount: 0 },
      { slug: "toefl", name: "Luyện nghe kiểu TOEFL", lessonCount: 0 },
      { slug: "oet", name: "Tiếng Anh y khoa (OET)", lessonCount: 0 },
      { slug: "ipa", name: "Phát âm IPA", lessonCount: 0 },
      { slug: "con-so", name: "Con số", lessonCount: 0 },
      { slug: "danh-van-ten", name: "Đánh vần tên riêng", lessonCount: 0 },
      { slug: "hoc-qua-bai-hat", name: "Học qua bài hát", lessonCount: 0 },
    ]);
  });

  it("lets an Operator add a Collection at the end, its slug made from its name", async () => {
    const { operator } = await withOperator();

    const added = await operator.createDictationCollection("  Phỏng   vấn  ");

    expect(added).toMatchObject({ slug: "phong-van", name: "Phỏng vấn" });
    const names = (await operator.listDictationCollections()).map((c) => c.name);
    expect(names.at(-1)).toBe("Phỏng vấn");
  });

  it.each(["Hội thoại", "  hội THOẠI ", "Hội thoại".normalize("NFD")])(
    "refuses a Collection named %j because the name is taken",
    async (name) => {
      const { operator } = await withOperator();

      await expect(operator.createDictationCollection(name)).rejects.toThrow(
        DuplicateDictationCollectionError,
      );
      expect(await operator.listDictationCollections()).toHaveLength(14);
    },
  );

  it("refuses a Collection with a blank name", async () => {
    const { operator } = await withOperator();

    await expect(operator.createDictationCollection("   ")).rejects.toThrow(
      BlankTitleError,
    );
  });

  it("lets an Operator rename a Collection, keeping its slug", async () => {
    const { operator } = await withOperator();
    const stories = await collection(operator, "truyen-ngan");

    await operator.renameDictationCollection(stories.id, "Truyện kể");

    expect(await operator.getDictationCollection("truyen-ngan")).toMatchObject({
      id: stories.id,
      name: "Truyện kể",
    });
  });

  it("refuses to rename a Collection to another Collection's name", async () => {
    const { operator } = await withOperator();
    const stories = await collection(operator, "truyen-ngan");

    await expect(
      operator.renameDictationCollection(stories.id, "hội thoại"),
    ).rejects.toThrow(DuplicateDictationCollectionError);
  });

  it("lets an Operator move a Collection up and down the list", async () => {
    const { operator } = await withOperator();
    const ielts = await collection(operator, "ielts");
    const talk = await collection(operator, "hoi-thoai");

    await operator.moveDictationCollection(ielts.id, "up");
    await operator.moveDictationCollection(talk.id, "down");

    expect((await slugs(operator)).slice(0, 5)).toEqual([
      "truyen-ngan",
      "truyen-thieu-nhi",
      "hoi-thoai",
      "ielts",
      "toeic",
    ]);
  });

  it("leaves the list as it is when a Collection moves past either end", async () => {
    const { operator } = await withOperator();

    await operator.moveDictationCollection((await collection(operator, "truyen-ngan")).id, "up");
    await operator.moveDictationCollection((await collection(operator, "hoc-qua-bai-hat")).id, "down");

    expect(await slugs(operator)).toEqual([
      "truyen-ngan",
      "hoi-thoai",
      "truyen-thieu-nhi",
      "toeic",
      "ielts",
      "video-ngau-nhien",
      "tin-tuc",
      "ted",
      "toefl",
      "oet",
      "ipa",
      "con-so",
      "danh-van-ten",
      "hoc-qua-bai-hat",
    ]);
  });

  it("lets an Operator delete an empty Collection", async () => {
    const { operator } = await withOperator();
    const added = await operator.createDictationCollection("Phỏng vấn");

    await operator.deleteDictationCollection(added.id);

    expect(await operator.getDictationCollection("phong-van")).toBeNull();
  });

  it("refuses to delete a Collection that still has a Dictation Lesson", async () => {
    const { operator } = await withOperator();
    const talk = await collection(operator, "hoi-thoai");
    await operator.createDictationLesson({
      collectionId: talk.id,
      title: "At the café",
      level: "A2",
    });

    await expect(operator.deleteDictationCollection(talk.id)).rejects.toThrow(
      DictationCollectionHasLessonsError,
    );
    expect(await collection(operator, "hoi-thoai")).toMatchObject({ lessonCount: 1 });
  });

  it("refuses every Collection action to someone who is not an Operator", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    expect("createDictationCollection" in core).toBe(false);
    expect("createDictationLesson" in core).toBe(false);
    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });
});

type Operator = Awaited<ReturnType<typeof withOperator>>["operator"];

async function withOperator() {
  const test = await createTestCore({ now });
  return { ...test, operator: await test.signInOperator() };
}

async function collection(operator: Operator, slug: string) {
  const found = await operator.getDictationCollection(slug);
  if (!found) throw new Error(`No Collection "${slug}"`);
  return found;
}

async function slugs(operator: Operator) {
  return (await operator.listDictationCollections()).map((c) => c.slug);
}
