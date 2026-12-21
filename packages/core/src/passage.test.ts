import { describe, expect, it } from "vitest";
import { NotOperatorError, PassageNotDraftError, type Core } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Passage", () => {
  it("lets an Operator create a draft Passage split into Sentence pairs", async () => {
    const { core, operator } = await withOperator();
    const meetings = await topicNamed(core, "Họp hành");

    const id = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId: meetings.id,
      english: "The meeting starts at nine. Please be on time!\nBring your notes.",
      vietnamese: "Cuộc họp bắt đầu lúc chín giờ. Vui lòng đến đúng giờ!\nMang theo ghi chú.",
    });

    expect(await operator.getPassage(id)).toEqual({
      id,
      level: "A2",
      length: "short",
      topic: meetings,
      state: "draft",
      source: "operator",
      english: [
        "The meeting starts at nine.",
        "Please be on time!",
        "Bring your notes.",
      ],
      vietnamese: [
        "Cuộc họp bắt đầu lúc chín giờ.",
        "Vui lòng đến đúng giờ!",
        "Mang theo ghi chú.",
      ],
    });
  });

  it("refuses to create a Passage with a Topic that does not exist", async () => {
    const { operator } = await withOperator();
    const missing = "00000000-0000-0000-0000-000000000000";

    await expect(
      operator.createPassage({
        level: "B1",
        length: "medium",
        topicId: missing,
        english: "Hello.",
        vietnamese: "Xin chào.",
      }),
    ).rejects.toThrow(`No Topic "${missing}"`);
  });

  it("lets an Operator fix the text of a draft's Sentence on one side", async () => {
    const { operator, id } = await withDraft({
      english: "Hello. See you.",
      vietnamese: "Xin chao. Hẹn gặp lại.",
    });

    await operator.editDraftSentence(id, "vietnamese", 0, "  Xin chào. ");

    expect(await operator.getPassage(id)).toMatchObject({
      english: ["Hello.", "See you."],
      vietnamese: ["Xin chào.", "Hẹn gặp lại."],
    });
  });

  it("lets an Operator merge two neighbouring Sentences on one side", async () => {
    const { operator, id } = await withDraft({
      english: "Send the report today, please.",
      vietnamese: "Hãy gửi báo cáo. Ngay hôm nay nhé.",
    });

    await operator.mergeDraftSentences(id, "vietnamese", 0);

    expect(await operator.getPassage(id)).toMatchObject({
      english: ["Send the report today, please."],
      vietnamese: ["Hãy gửi báo cáo. Ngay hôm nay nhé."],
    });
  });

  it("refuses to merge the last Sentence of a side with nothing after it", async () => {
    const { operator, id } = await withDraft({
      english: "One. Two.",
      vietnamese: "Một. Hai.",
    });

    await expect(operator.mergeDraftSentences(id, "english", 1)).rejects.toThrow(
      "No Sentence at position 2",
    );
  });

  it("lets an Operator split a Sentence in two on one side", async () => {
    const { operator, id } = await withDraft({
      english: "Check the numbers and send them back.",
      vietnamese: "Kiểm tra số liệu. Rồi gửi lại.",
    });
    const english = "Check the numbers and send them back.";

    await operator.splitDraftSentence(
      id,
      "english",
      0,
      english.indexOf("and send"),
    );

    expect(await operator.getPassage(id)).toMatchObject({
      english: ["Check the numbers", "and send them back."],
      vietnamese: ["Kiểm tra số liệu.", "Rồi gửi lại."],
    });
  });

  it.each([0, 5, -1, 1.5])(
    "refuses to split the Sentence \"Done.\" at %j",
    async (at) => {
      const { operator, id } = await withDraft({
        english: "Done.",
        vietnamese: "Xong.",
      });

      await expect(
        operator.splitDraftSentence(id, "english", 0, at),
      ).rejects.toThrow("Cannot split");
      expect(await operator.getPassage(id)).toMatchObject({ english: ["Done."] });
    },
  );

  it("lets an Operator change a draft's level, length and Topic", async () => {
    const { core, operator, id } = await withDraft({
      english: "Hello.",
      vietnamese: "Xin chào.",
    });
    const software = await topicNamed(core, "IT & Phần mềm");

    await operator.setDraftPassageDetails(id, {
      level: "C1",
      length: "long",
      topicId: software.id,
    });

    expect(await operator.getPassage(id)).toMatchObject({
      level: "C1",
      length: "long",
      topic: software,
    });
  });

  it("refuses to publish a draft whose sides have different Sentence counts", async () => {
    const { operator, id } = await withDraft({
      english: "Send the report today, please.",
      vietnamese: "Hãy gửi báo cáo. Ngay hôm nay nhé.",
    });

    expect(await operator.publishPassage(id)).toEqual({
      published: false,
      reasons: [{ kind: "count-mismatch", english: 1, vietnamese: 2 }],
    });
    expect(await operator.getPassage(id)).toMatchObject({ state: "draft" });
  });

  it("refuses to publish a draft with an empty Sentence, saying where", async () => {
    const { operator, id } = await withDraft({
      english: "One. Two.",
      vietnamese: "Một. Hai.",
    });
    await operator.editDraftSentence(id, "english", 1, "  ");

    expect(await operator.publishPassage(id)).toEqual({
      published: false,
      reasons: [{ kind: "empty-sentence", side: "english", position: 1 }],
    });
  });

  it("refuses to publish a draft with no Sentence at all", async () => {
    const { operator, id } = await withDraft({ english: "", vietnamese: "" });

    expect(await operator.publishPassage(id)).toEqual({
      published: false,
      reasons: [{ kind: "no-sentences" }],
    });
  });

  it("publishes a draft once both sides match, with each pair's other side accepted in each direction", async () => {
    const { operator, id } = await withDraft({
      english: "Send the report today, please.",
      vietnamese: "Hãy gửi báo cáo. Ngay hôm nay nhé.",
    });
    await operator.mergeDraftSentences(id, "vietnamese", 0);

    expect(await operator.publishPassage(id)).toEqual({ published: true });

    expect(await operator.getPassage(id)).toMatchObject({ state: "published" });
    expect(await operator.acceptedTranslationsOf(id, 0)).toEqual([
      {
        direction: "en-vi",
        text: "Hãy gửi báo cáo. Ngay hôm nay nhé.",
        source: "passage",
        state: "accepted",
      },
      {
        direction: "vi-en",
        text: "Send the report today, please.",
        source: "passage",
        state: "accepted",
      },
    ]);
  });

  it("refuses to change a published Passage's Sentences or details as a draft", async () => {
    const { core, operator, id } = await withDraft({
      english: "One. Two.",
      vietnamese: "Một. Hai.",
    });
    await operator.publishPassage(id);
    const meetings = await topicNamed(core, "Họp hành");

    await expect(
      operator.editDraftSentence(id, "english", 0, "Uno."),
    ).rejects.toThrow(PassageNotDraftError);
    await expect(
      operator.mergeDraftSentences(id, "english", 0),
    ).rejects.toThrow(PassageNotDraftError);
    await expect(
      operator.splitDraftSentence(id, "english", 0, 2),
    ).rejects.toThrow(PassageNotDraftError);
    await expect(
      operator.setDraftPassageDetails(id, {
        level: "B2",
        length: "long",
        topicId: meetings.id,
      }),
    ).rejects.toThrow(PassageNotDraftError);
    expect(await operator.publishPassage(id)).toEqual({
      published: false,
      reasons: [{ kind: "not-draft" }],
    });
    expect(await operator.getPassage(id)).toMatchObject({
      level: "A2",
      english: ["One.", "Two."],
    });
  });

  it("lets an Operator delete a draft Passage", async () => {
    const { operator, id } = await withDraft({
      english: "Hello.",
      vietnamese: "Xin chào.",
    });

    await operator.deleteDraftPassage(id);

    expect(await operator.getPassage(id)).toBeNull();
  });

  it("refuses to delete a published Passage", async () => {
    const { operator, id } = await withDraft({
      english: "Hello.",
      vietnamese: "Xin chào.",
    });
    await operator.publishPassage(id);

    await expect(operator.deleteDraftPassage(id)).rejects.toThrow(
      PassageNotDraftError,
    );
    expect(await operator.getPassage(id)).toMatchObject({ state: "published" });
    expect(await operator.acceptedTranslationsOf(id, 0)).toHaveLength(2);
  });

  it("lists Passages newest first, filtered by state, level and Topic", async () => {
    const { core, clock, operator } = await withOperator();
    const office = await topicNamed(core, "Văn phòng");
    const meetings = await topicNamed(core, "Họp hành");
    const create = async (
      level: "A2" | "B1",
      topicId: string,
      english: string,
      minutes: number,
    ) => {
      clock.set(new Date(now.getTime() + minutes * 60_000));
      return operator.createPassage({
        level,
        length: "short",
        topicId,
        english,
        vietnamese: "Một. Hai.",
      });
    };
    const printer = await create("A2", office.id, "The printer is out. Fix it.", 1);
    const agenda = await create("B1", meetings.id, "Read the agenda. Then reply.", 2);
    const minutes = await create("A2", meetings.id, "Take minutes. Share them.", 3);
    await operator.publishPassage(minutes);

    const ids = async (filter: Parameters<typeof operator.listPassages>[0]) =>
      (await operator.listPassages(filter)).map((p) => p.id);

    expect(await ids({})).toEqual([minutes, agenda, printer]);
    expect(await ids({ state: "draft" })).toEqual([agenda, printer]);
    expect(await ids({ level: "A2" })).toEqual([minutes, printer]);
    expect(await ids({ topicId: meetings.id, state: "published" })).toEqual([
      minutes,
    ]);
    expect((await operator.listPassages({ level: "B1" }))[0]).toEqual({
      id: agenda,
      level: "B1",
      length: "short",
      topic: meetings,
      state: "draft",
      source: "operator",
      firstSentence: "Read the agenda.",
      sentenceCount: 2,
    });
  });

  it("gives a Learner no way to create a Passage", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    expect("createPassage" in core).toBe(false);
    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });
});

async function topicNamed(core: Core, name: string) {
  const topic = (await core.listTopics()).find((t) => t.name === name);
  if (!topic) throw new Error(`No Topic named ${name}`);
  return topic;
}

async function withDraft(texts: { english: string; vietnamese: string }) {
  const test = await withOperator();
  const topic = await topicNamed(test.core, "Văn phòng");
  const id = await test.operator.createPassage({
    level: "A2",
    length: "short",
    topicId: topic.id,
    ...texts,
  });
  return { ...test, id };
}

async function withOperator() {
  const test = await createTestCore({ now });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  return { ...test, operator: await test.core.asOperator(userId) };
}
