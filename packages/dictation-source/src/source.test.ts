import { describe, expect, it } from "vitest";
import { audioFileName, lessonIdFrom } from "./source";

describe("lessonIdFrom", () => {
  it("reads the id an exercise address ends in", () => {
    expect(lessonIdFrom("https://dailydictation.com/exercises/ielts-listening/cam21-test-1-part-1.2364/listen-and-type")).toBe(2364);
    expect(lessonIdFrom("https://dailydictation.com/exercises/toeic/conversation-2.1037")).toBe(1037);
    expect(lessonIdFrom("https://dailydictation.com/exercises/toeic/conversation-2.1037/listen-and-type?x=1")).toBe(1037);
  });

  it("takes a bare id", () => {
    expect(lessonIdFrom(" 1481 ")).toBe(1481);
  });

  it("throws on an address with no id", () => {
    expect(() => lessonIdFrom("https://dailydictation.com/exercises/toeic")).toThrow(/No lesson id/);
  });
});

describe("audioFileName", () => {
  it("pads the position to two digits", () => {
    expect(audioFileName(7)).toBe("07.mp3");
    expect(audioFileName(70)).toBe("70.mp3");
  });
});
