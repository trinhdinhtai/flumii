import { describe, expect, it } from "vitest";
import { explanationSections, lessonFormula, lessonSummary } from "./grammar-text";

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

  it("is summed up by the first sentence of its first paragraph, past any heading", () => {
    expect(lessonSummary("## Khi nào dùng\n- mục\n\nDùng **to be** để nói. Câu hai.")).toBe("Dùng to be để nói.");
    expect(lessonSummary("- chỉ có danh sách")).toBe("");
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
