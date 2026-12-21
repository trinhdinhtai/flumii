import { describe, expect, it } from "vitest";
import { formatStart, parseStart } from "./song-start-text";

describe("song start as the Operator reads and types it", () => {
  it("shows minutes, seconds and tenths", () => {
    expect(formatStart(84_200)).toBe("1:24,2");
    expect(formatStart(3_217)).toBe("0:03,2");
    expect(formatStart(0)).toBe("0:00,0");
  });

  it.each([
    ["1:24,2", 84_200],
    ["1:24.2", 84_200],
    [" 1:24 ", 84_000],
    ["84,2", 84_200],
    ["84.25", 84_250],
    ["0", 0],
    ["10:05,5", 605_500],
  ])("reads %j as %i ms", (text, ms) => {
    expect(parseStart(text)).toBe(ms);
  });

  it("reads a blank box as no start", () => {
    expect(parseStart("  ")).toBeNull();
  });

  it.each(["abc", "1:60", "-3", "1:2:3", "1,2,3", ":5"])("does not read %j", (text) => {
    expect(parseStart(text)).toBeUndefined();
  });
});
