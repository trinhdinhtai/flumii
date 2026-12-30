import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawExercises } from "./grammar-draw";
import type { GrammarExerciseDifficulty } from "./grammar-lesson";
import {
  explanationGroups,
  explanationSections,
  gapParts,
  lessonFormula,
  lessonSummary,
  matchedAnswer, matchedGapAnswer,
  matchedOrder,
} from "./grammar-text";

const plain = (text: string) => [{ text, bold: false }];

describe("A Grammar Lesson's explanation", () => {
  it("is one step with no heading when it has no ## lines, one paragraph per blank line", () => {
    expect(explanationSections("Dùng **to be** để nói.\nDòng hai.\n\nĐoạn sau.")).toEqual([
      {
        heading: null,
        blocks: [
          {
            kind: "paragraph",
            parts: [
              { text: "Dùng ", bold: false },
              { text: "to be", bold: true },
              { text: " để nói.\nDòng hai.", bold: false },
            ],
          },
          { kind: "paragraph", parts: plain("Đoạn sau.") },
        ],
      },
    ]);
  });

  it("splits into steps at ## lines, and reads lists, pairs and formulas", () => {
    const sections = explanationSections(
      [
        "Mở đầu.",
        "## Ba **dạng**",
        "Đi theo chủ ngữ:",
        "- I → **am**",
        "- you, we, they → **are**",
        "",
        "## Phủ định",
        "> S + am/is/are + **not**",
        "- Viết tắt: isn't",
        "- Hoặc aren't",
        "- Một mục → đơn lẻ vẫn là danh sách? Không, vì mục trên không có mũi tên.",
      ].join("\n"),
    );

    expect(sections.map((s) => s.heading)).toEqual([null, "Ba dạng", "Phủ định"]);
    expect(sections[1].blocks).toEqual([
      { kind: "paragraph", parts: plain("Đi theo chủ ngữ:") },
      {
        kind: "pairs",
        rows: [
          { left: plain("I"), right: [{ text: "am", bold: true }] },
          { left: plain("you, we, they"), right: [{ text: "are", bold: true }] },
        ],
      },
    ]);
    expect(sections[2].blocks.map((b) => b.kind)).toEqual(["formula", "list"]);
    expect(sections[2].blocks[1]).toMatchObject({ kind: "list", items: { length: 3 } });
  });

  it("reads ✗ lines as mistakes, each with its right sentence after the arrow", () => {
    const [step] = explanationSections("✗ She very tall. → She **is** very tall.\n✗ I am agree.");

    expect(step.blocks).toEqual([
      {
        kind: "mistakes",
        rows: [
          {
            wrong: plain("She very tall."),
            right: [
              { text: "She ", bold: false },
              { text: "is", bold: true },
              { text: " very tall.", bold: false },
            ],
            why: null,
          },
          { wrong: plain("I am agree."), right: null, why: null },
        ],
      },
    ]);
  });

  it("reads plain lines right under a mistake as why it is wrong", () => {
    const [step] = explanationSections(
      "✗ She very tall. → She is very tall.\nDo not leave out **be**\nbefore an adjective.\n✗ I am agree. → I agree.\n\nA paragraph.",
    );

    expect(step.blocks).toEqual([
      {
        kind: "mistakes",
        rows: [
          {
            wrong: plain("She very tall."),
            right: plain("She is very tall."),
            why: [
              { text: "Do not leave out ", bold: false },
              { text: "be", bold: true },
              { text: " before an adjective.", bold: false },
            ],
          },
          { wrong: plain("I am agree."), right: plain("I agree."), why: null },
        ],
      },
      { kind: "paragraph", parts: plain("A paragraph.") },
    ]);
  });

  it("reads a formula line with an arrow as a sentence and what it becomes", () => {
    const [step] = explanationSections("> I am tired. → She said she **was** tired.\n> She **was** tired.");

    expect(step.blocks).toEqual([
      {
        kind: "formula",
        rows: [
          {
            from: plain("I am tired."),
            to: [
              { text: "She said she ", bold: false },
              { text: "was", bold: true },
              { text: " tired.", bold: false },
            ],
          },
          {
            from: null,
            to: [
              { text: "She ", bold: false },
              { text: "was", bold: true },
              { text: " tired.", bold: false },
            ],
          },
        ],
      },
    ]);
  });

  it("groups a step's blocks under its bold labels, each out of its paragraph", () => {
    const [step] = explanationSections(
      "Mở đầu.\n\n**Khẳng định:**\n> I can.\n\n**Phủ định:** thêm **not**.\n> I cannot.\n\n**For** không phải nhãn: đúng vậy.",
    );

    const groups = explanationGroups(step.blocks);

    expect(groups.map((g) => [g.label, g.blocks.map((b) => b.kind)])).toEqual([
      [null, ["paragraph"]],
      ["Khẳng định", ["formula"]],
      ["Phủ định", ["paragraph", "formula", "paragraph"]],
    ]);
    expect(groups[2].blocks[0]).toEqual({
      kind: "paragraph",
      parts: [
        { text: "Thêm ", bold: false },
        { text: "not", bold: true },
        { text: ".", bold: false },
      ],
    });
    expect(explanationGroups([])).toEqual([]);
  });

  it("is summed up by the first sentence of its first paragraph, past any heading", () => {
    expect(lessonSummary("## Khi nào dùng\n- mục\n\nDùng **to be** để nói. Câu hai.")).toBe("Dùng to be để nói.");
    expect(lessonSummary("- chỉ có danh sách")).toBe("");
    // An explanation may have marks that are not paired.
    expect(lessonSummary("Dùng **to be để nói. Câu hai.")).toBe("Dùng to be để nói.");
  });

  it("shows on the path by the first line of its first formula, with its bold words", () => {
    expect(lessonFormula("Mở đầu.\n\n## Cấu trúc\n> Chủ ngữ + **can** + động từ\n> Phủ định: **can't**\n\n> Sau")).toEqual([
      { text: "Chủ ngữ + ", bold: false },
      { text: "can", bold: true },
      { text: " + động từ", bold: false },
    ]);
    expect(lessonFormula("Không có công thức.")).toBeNull();
  });
});

describe("Grading a gap Grammar Exercise", () => {
  const exercise = { prompt: "Lan and Mai ___ at home, but Nam was. They were out. (be, phủ định)", answers: ["weren't"] };

  it.each(["weren't", "WEREN’T", "were not", " were   not. "])("takes %j for weren't", (given) => {
    expect(matchedGapAnswer(given, exercise)).toBe("weren't");
  });

  it.each([
    ["the sentence", "Lan and Mai weren't at home, but Nam was."],
    ["the sentence, its contraction in full and no comma", "lan and mai were not at home but Nam was"],
    ["the whole prompt without its hint", "Lan and Mai weren't at home, but Nam was. They were out."],
    ["the whole prompt with its hint", "Lan and Mai weren't at home, but Nam was. They were out. (be, phủ định)"],
  ])("takes %s typed again with the answer in it", (_, given) => {
    expect(matchedGapAnswer(given, exercise)).toBe("weren't");
  });

  it.each([
    "were",
    "wasn't",
    "Lan and Mai were at home, but Nam was.",
    "Lan and Mai weren't",
    "Lan and Mai weren't at school, but Nam was.",
    "They were out.",
    "be, phủ định",
    ".",
  ])("does not take %j", (given) => {
    expect(matchedGapAnswer(given, exercise)).toBeNull();
  });

  it("takes the sentence alone when another, or the one it is made from, comes before it", () => {
    const after = { prompt: "Can your sister drive? No, she ___. (can, phủ định)", answers: ["can't"] };
    expect(matchedGapAnswer("No, she cannot", after)).toBe("can't");
    const reported = { prompt: '"I am tired." → Yesterday Lan said that she ___ tired. (be)', answers: ["was"] };
    expect(matchedGapAnswer("Yesterday Lan said that she was tired.", reported)).toBe("was");
  });

  it("reads a contraction that joins the answer to the word before it", () => {
    expect(matchedGapAnswer("She's finished.", { prompt: "She ___ finished.", answers: ["has"] })).toBe("has");
    expect(matchedGapAnswer("She's finished.", { prompt: "She ___ finished.", answers: ["had"] })).toBeNull();
  });

  it("tells the accepted answer written most like what was typed", () => {
    const both = { prompt: "She ___ here.", answers: ["isn't", "is not"] };
    expect(matchedGapAnswer("Is not", both)).toBe("is not");
    expect(matchedGapAnswer("Isn't", both)).toBe("isn't");
  });
});

describe("Grading a sentence typed in full", () => {
  const answers = ["If it rains, we won't go.", "We won't go if it rains."];

  it.each([
    ["if it rains we will not go", answers[0]],
    ["If it rains,  we won’t go!", answers[0]],
    ["we will not go, if it rains", answers[1]],
  ])("takes %j", (given, answer) => {
    expect(matchedAnswer(given, answers)).toBe(answer);
  });

  it.each(["If it rains, we don't go.", "If it rains", "If it will rain, we won't go.", "", "."])("does not take %j", (given) => {
    expect(matchedAnswer(given, answers)).toBeNull();
  });

  it("reads 's as is or has, but never one of them as the other", () => {
    expect(matchedAnswer("She's gone.", ["She has gone."])).toBe("She has gone.");
    expect(matchedAnswer("She is gone.", ["She has gone."])).toBeNull();
  });
});

describe("Grading a word order Grammar Exercise", () => {
  const orders = [["if", "it rains,", "we", "stay"], ["we", "stay", "if", "it rains,"]];

  it("tells the right order given, whatever the letter case and commas, or none", () => {
    expect(matchedOrder(["We", "stay", "if", "it rains"], orders)).toBe(orders[1]);
    expect(matchedOrder(["it rains,", "if", "we", "stay"], orders)).toBeNull();
  });
});

describe("The Grammar Exercises of content/grammar", () => {
  type Exercise = {
    kind: string;
    prompt: string;
    difficulty: GrammarExerciseDifficulty;
    point: string;
    answers: string[];
    orders: string[][];
  };
  type Lesson = { title: string; level: string; points: string[]; exercises: Exercise[] };
  const folder = new URL("../../../content/grammar/", import.meta.url);
  const lessons = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".json"))
    .map((name) => JSON.parse(readFileSync(new URL(name.replaceAll("\\", "/"), folder), "utf8")) as Lesson);
  const exercises = lessons.flatMap((lesson) => lesson.exercises);
  const gaps = exercises.filter(({ kind }) => kind === "gap");
  const wordOrders = exercises.filter(({ kind }) => kind === "order");

  it("take every answer of theirs, alone and in the sentence", () => {
    expect(gaps.length).toBeGreaterThan(100);
    for (const exercise of gaps) {
      const { before, after } = gapParts(exercise.prompt)!;
      for (const answer of exercise.answers) {
        expect(matchedGapAnswer(answer, exercise)).toBe(answer);
        const sentence = `${before}${answer}${after}`.replace(/\([^)]*\)/g, "");
        expect(matchedGapAnswer(sentence, exercise), sentence).not.toBeNull();
      }
    }
  });

  it("take every right order of theirs", () => {
    expect(wordOrders.length).toBeGreaterThan(50);
    for (const { orders } of wordOrders) for (const order of orders) expect(matchedOrder(order, orders)).toBe(order);
  });

  // The lessons whose bank is not written yet still have the 10 exercises they began with.
  const banks = lessons.filter((lesson) => lesson.exercises.length > 10);

  it("are a whole bank in every lesson of the levels written so far", () => {
    const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
    const written = lessons.filter(({ level }) => levels.includes(level));
    expect([...new Set(written.map(({ level }) => level))]).toEqual(levels);
    expect(written.filter((lesson) => !banks.includes(lesson)).map(({ title }) => title)).toEqual([]);
  });

  it("make banks of 40, of the difficulties and eight kinds of the template, about every point of their lesson", () => {
    expect(banks.map(({ title }) => title)).toEqual(expect.arrayContaining(["Động từ to be", "Câu điều kiện loại 1 và loại 2"]));
    for (const { title, points, exercises: bank } of banks) {
      const ofDifficulty = [1, 2, 3].map((level) => bank.filter(({ difficulty }) => difficulty === level).length);
      expect(ofDifficulty, title).toEqual([15, 15, 10]);
      expect([...new Set(bank.map(({ kind }) => kind))].sort(), title).toEqual(
        ["choice", "cloze", "correction", "gap", "judge", "matching", "order", "rewrite"],
      );
      expect([...new Set(bank.map(({ point }) => point))].sort(), title).toEqual([...points].sort());
    }
  });

  it("make banks a first run draws 4 of difficulty 1 and 4 of 2 from, at most 2 of a kind", () => {
    for (const { title, exercises: bank } of banks) {
      const drawable = bank.map((exercise, i) => ({ ...exercise, id: `${i}` }));
      const run = drawExercises(drawable, { first: true, metAt: new Map(), previous: new Set() }, Math.random);
      expect(run.map(({ difficulty }) => difficulty), title).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
      const kinds = run.map(({ kind }) => kind);
      expect(kinds.filter((kind) => kinds.filter((other) => other === kind).length > 2), title).toEqual([]);
    }
  });
});
