import { describe, expect, it } from "vitest";
import { audioKey, lessonRefFrom } from "./work";

describe("lessonRefFrom", () => {
  it("reads <collection>/<slug>", () => {
    expect(lessonRefFrom("ielts/cam21-test-1-part-1")).toEqual({ collection: "ielts", slug: "cam21-test-1-part-1" });
  });

  it.each(["ielts", "ielts/", "ielts/a/b", "IELTS/x", "ielts/cam 21", "../x"])("refuses %j", (text) => {
    expect(() => lessonRefFrom(text)).toThrow(/is not <collection>\/<slug>/);
  });
});

describe("audioKey", () => {
  it("puts the audio under dictation/<collection>/<slug>/", () => {
    expect(audioKey({ collection: "toeic", slug: "practice-1-conversation-2" }, "07.mp3")).toBe(
      "dictation/toeic/practice-1-conversation-2/07.mp3",
    );
  });
});
