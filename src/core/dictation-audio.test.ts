import { describe, expect, it } from "vitest";
import { TtsNotConfiguredError, type DictationLineInput } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-10T08:00:00Z");

describe("Dictation audio", () => {
  it("speaks every line in a British and an American accent, in its speaker's voice", async () => {
    const { operator, id, heard } = await withDraft([
      line({ english: "Good morning.", voice: "female" }),
      line({ english: "Hi, Anna.", voice: "male" }),
    ]);

    expect(await operator.generateDictationAudio(id)).toEqual({ made: 4, failed: [] });

    const [first, second] = await linesOf(operator, id);
    expect(heard(first.audioUk)).toBe("uk:female:Good morning.");
    expect(heard(first.audioUs)).toBe("us:female:Good morning.");
    expect(heard(second.audioUk)).toBe("uk:male:Hi, Anna.");
    expect(heard(second.audioUs)).toBe("us:male:Hi, Anna.");
  });

  it("lists the lines it cannot speak without stopping the others, and makes only what is missing next time", async () => {
    let down = true;
    const { operator, id, heard, spoken } = await withDraft(
      [line({ english: "One." }), line({ english: "Two." }), line({ english: "Three." })],
      createFakeWordAudio({ fail: (text, accent) => down && text === "Two." && accent === "us" }),
    );

    expect(await operator.generateDictationAudio(id)).toEqual({
      made: 5,
      failed: [{ position: 1, accent: "us" }],
    });
    const [, two, three] = await linesOf(operator, id);
    expect(heard(two.audioUk)).toBe("uk:female:Two.");
    expect(two.audioUs).toBeNull();
    expect(heard(three.audioUs)).toBe("us:female:Three.");

    down = false;
    spoken.length = 0;
    expect(await operator.generateDictationAudio(id)).toEqual({ made: 1, failed: [] });
    expect(spoken).toEqual(["us:female:Two."]);
    expect(heard((await linesOf(operator, id))[1].audioUs)).toBe("us:female:Two.");
  });

  it("says each word with a pronunciation on its own in both accents, once whatever its case", async () => {
    const ipa = (word: string) => ({ word, uk: "x", us: "x" });
    const { operator, id, heard, spoken } = await withDraft([
      line({ english: "It doesn't snow.", pronunciations: [ipa("doesn't"), ipa("snow")] }),
      line({ english: "Snow, snow!", pronunciations: [ipa("snow")] }),
    ]);

    await operator.generateDictationAudio(id);

    expect(spoken.filter((said) => !said.includes(":female:")).sort()).toEqual([
      "uk:doesn't",
      "uk:snow",
      "us:doesn't",
      "us:snow",
    ]);
    const [first, second] = await linesOf(operator, id);
    expect(first.pronunciations.map((word) => [heard(word.audioUk!), heard(word.audioUs!)])).toEqual([
      ["uk:doesn't", "us:doesn't"],
      ["uk:snow", "us:snow"],
    ]);
    expect(second.pronunciations[0].audioUk).toBe(first.pronunciations[1].audioUk);
  });

  it("tries a word it could not say again next time, and keeps the audio of words still in a changed line", async () => {
    let down = true;
    const ipa = (word: string) => ({ word, uk: "x", us: "x" });
    const { core, operator, id, heard } = await withDraft(
      [line({ english: "Nice colour.", pronunciations: [ipa("nice"), ipa("colour")] })],
      createFakeWordAudio({ fail: (text, accent, voice) => down && !voice && text === "colour" && accent === "us" }),
    );

    await operator.generateDictationAudio(id);
    expect((await linesOf(operator, id))[0].pronunciations[1].audioUs).toBeUndefined();

    down = false;
    expect(await core.generateDictationWordAudio(id)).toEqual({ made: 1, failed: 0 });
    await operator.editDictationLine(id, 0, line({ english: "What a colour." }));
    expect(
      (await linesOf(operator, id))[0].pronunciations.map((word) => [word.word, heard(word.audioUs!)]),
    ).toEqual([["colour", "us:colour"]]);
  });

  it("leaves a line with no English yet without audio", async () => {
    const { operator, id, spoken } = await withDraft([line({ english: "" })]);

    expect(await operator.generateDictationAudio(id)).toEqual({ made: 0, failed: [] });
    expect(spoken).toEqual([]);
  });

  it("names each file by the exact words, accent and voice, keeping letter case apart", async () => {
    const { operator, id } = await withDraft([
      line({ english: "Hello there." }),
      line({ english: "hello there." }),
      line({ english: "Hello there.", voice: "male" }),
      line({ english: "Hello there." }),
    ]);

    await operator.generateDictationAudio(id);

    const [upper, lower, male, again] = await linesOf(operator, id);
    expect(upper.audioUk).toMatch(/^https:\/\/audio\.test\/dictation\/uk\/female\/[0-9a-f]{64}\.mp3$/);
    expect(male.audioUk).toMatch(/\/dictation\/uk\/male\//);
    expect(new Set([upper.audioUk, lower.audioUk, male.audioUk, upper.audioUs]).size).toBe(4);
    expect(again.audioUk).toBe(upper.audioUk);
  });

  it("drops a draft line's audio when its English or voice changes, and keeps it otherwise", async () => {
    const { operator, id } = await withDraft([
      line({ english: "One." }),
      line({ english: "Two." }),
      line({ english: "Three." }),
    ]);
    await operator.generateDictationAudio(id);
    const before = await linesOf(operator, id);

    await operator.editDictationLine(id, 0, line({ english: "One!" }));
    await operator.editDictationLine(id, 1, line({ english: "Two.", voice: "male" }));
    await operator.editDictationLine(id, 2, line({ english: "Three.", speaker: "Ben", vietnamese: "Ba." }));

    const [one, two, three] = await linesOf(operator, id);
    expect([one.audioUk, one.audioUs, two.audioUk, two.audioUs]).toEqual([null, null, null, null]);
    expect([three.audioUk, three.audioUs]).toEqual([before[2].audioUk, before[2].audioUs]);
  });

  it("keeps each line's audio when lines are moved or removed", async () => {
    const { operator, id, heard } = await withDraft([
      line({ english: "One." }),
      line({ english: "Two." }),
      line({ english: "Three." }),
    ]);
    await operator.generateDictationAudio(id);

    await operator.moveDictationLine(id, 2, 0);
    await operator.removeDictationLine(id, 1);

    const lines = await linesOf(operator, id);
    expect(lines.map((l) => heard(l.audioUs))).toEqual(["us:female:Three.", "us:female:Two."]);
  });

  it("says clearly when no TTS is set up", async () => {
    const test = await createTestCore({ now });
    const operator = await test.signInOperator();
    const talk = (await operator.getDictationCollection("hoi-thoai"))!;
    const id = await operator.createDictationLesson({ collectionId: talk.id, title: "Hi", level: "A1" });

    await expect(operator.generateDictationAudio(id)).rejects.toThrow(TtsNotConfiguredError);
  });
});

type Fake = ReturnType<typeof createFakeWordAudio>;
type Operator = Awaited<ReturnType<typeof withDraft>>["operator"];

async function withDraft(lines: DictationLineInput[], fake: Fake = createFakeWordAudio()) {
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const id = await operator.createDictationLesson({
    collectionId: talk.id,
    title: "At the café",
    level: "A2",
  });
  for (const input of lines) await operator.addDictationLine(id, input);
  return { ...test, ...fake, operator, id };
}

function line(overrides: Partial<DictationLineInput> = {}): DictationLineInput {
  return {
    speaker: "Anna",
    voice: "female",
    english: "Good morning.",
    vietnamese: "Chào buổi sáng.",
    acceptedSpellings: [],
    ...overrides,
  };
}

async function linesOf(operator: Operator, id: string) {
  return (await operator.getDictationLesson(id))!.lines;
}
