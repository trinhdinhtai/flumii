import { describe, expect, it } from "vitest";
import type { GrammarLessonInPath, GrammarPathLevel } from "@flumii/core";
import { searchPath } from "./path-search";

function lesson(title: string, formula: string | null = null, summary = ""): GrammarLessonInPath {
  return {
    slug: title,
    title,
    summary,
    formula: formula === null ? null : [{ text: formula, bold: false }],
    status: "not-started",
    completed: false,
    known: false,
    best: null,
  };
}

const path: GrammarPathLevel[] = [
  { level: "A1", lessons: [lesson("Động từ to be", "S + am/is/are"), lesson("Phủ định", "S + isn't + V-ing")] },
  {
    level: "A2",
    lessons: [
      lesson("Câu bị động cơ bản", null, "Dùng khi người làm không quan trọng."),
      lesson("Câu điều kiện loại 1"),
    ],
  },
];

const found = (query: string) =>
  searchPath(path, query).map(({ level, lessons }) => [level, ...lessons.map(({ number, title }) => `${number} ${title}`)]);

describe("searchPath", () => {
  it("keeps the whole path when nothing is typed", () => {
    for (const query of ["", "  ", "+"]) expect(searchPath(path, query).map((l) => l.lessons.length)).toEqual([2, 2]);
  });

  it("finds a title without its accents, in any case or Unicode form, and drops the other levels", () => {
    for (const query of ["bi dong", "BỊ ĐỘNG", "bị động".normalize("NFD"), "bị độ"]) {
      expect(found(query)).toEqual([["A2", "1 Câu bị động cơ bản"]]);
    }
  });

  it("keeps each lesson's own number", () => {
    expect(found("điều kiện 1")).toEqual([["A2", "2 Câu điều kiện loại 1"]]);
  });

  it("searches the formula, but not the summary", () => {
    expect(found("are")).toEqual([["A1", "1 Động từ to be"]]);
    expect(found("isn’t")).toEqual([["A1", "2 Phủ định"]]);
    expect(found("quan trong")).toEqual([]);
  });

  it("matches words from their start only, and needs every one", () => {
    expect(found("ong")).toEqual([]);
    expect(found("bị động loại")).toEqual([]);
  });

  it("does not match words scattered over a formula, nor any but the last half typed", () => {
    const can = [{ level: "A1" as const, lessons: [lesson("Can", "Can + động từ + bị gì, biết gì")] }];
    expect(searchPath(can, "bi dong")).toEqual([]);
    expect(searchPath(can, "bi gi")).toHaveLength(1);
    expect(found("điề kiện")).toEqual([]);
  });
});
