import { describe, expect, it } from "vitest";
import { isWordDoubleClicked, type Release } from "./double-click";

const second: Release = { button: 0, detail: 2, shiftKey: false, clientX: 100, clientY: 40 };
const pressedAt = { clientX: 100, clientY: 40 };
const box = { left: 80, right: 120, top: 30, bottom: 50 };

describe("isWordDoubleClicked", () => {
  it("takes the second click on a word, though the hand shook a little", () => {
    expect(isWordDoubleClicked(second, pressedAt, "went", box)).toBe(true);
    expect(isWordDoubleClicked({ ...second, clientX: 102, clientY: 39 }, pressedAt, "don’t", box)).toBe(true);
  });

  it("leaves one click, three, and other buttons alone", () => {
    for (const other of [{ detail: 1 }, { detail: 3 }, { button: 2 }]) {
      expect(isWordDoubleClicked({ ...second, ...other }, pressedAt, "went", box)).toBe(false);
    }
  });

  it("leaves a selection made longer alone, by dragging or with Shift", () => {
    expect(isWordDoubleClicked({ ...second, clientX: 130 }, pressedAt, "went", box)).toBe(false);
    expect(isWordDoubleClicked({ ...second, clientY: 60 }, pressedAt, "went", box)).toBe(false);
    expect(isWordDoubleClicked({ ...second, shiftKey: true }, pressedAt, "went", box)).toBe(false);
  });

  it("leaves more than a word alone, as where the page has a click choose a whole line", () => {
    expect(isWordDoubleClicked(second, pressedAt, "gave up", box)).toBe(false);
  });

  it("leaves a word the page chose elsewhere alone, but not one clicked just beside", () => {
    expect(isWordDoubleClicked(second, pressedAt, "went", { ...box, left: 300, right: 340 })).toBe(false);
    expect(isWordDoubleClicked(second, pressedAt, "went", { ...box, top: 200, bottom: 220 })).toBe(false);
    expect(isWordDoubleClicked(second, pressedAt, "went", { ...box, top: 44, bottom: 64 })).toBe(true);
  });
});
