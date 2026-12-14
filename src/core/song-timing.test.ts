import { describe, expect, it } from "vitest";
import { songLineClips, songStartProblems } from "./song-timing";

describe("songLineClips", () => {
  it("plays each line from its start to the start of the next, and the last to the end of the video", () => {
    expect(songLineClips([0, 4200, 9800], 15000)).toEqual([
      { startMs: 0, endMs: 4200 },
      { startMs: 4200, endMs: 9800 },
      { startMs: 9800, endMs: 15000 },
    ]);
  });

  it("has no clip for a line with no start yet, nor for the line before it", () => {
    expect(songLineClips([1000, null, 7000], 15000)).toEqual([null, null, { startMs: 7000, endMs: 15000 }]);
  });

  it("has no clip for a line whose next line starts at the same moment", () => {
    expect(songLineClips([1000, 3000, 3000], 15000)).toEqual([
      { startMs: 1000, endMs: 3000 },
      null,
      { startMs: 3000, endMs: 15000 },
    ]);
  });

  it("has no clip for a line whose next line starts earlier", () => {
    expect(songLineClips([1000, 5000, 4000], 15000)).toEqual([
      { startMs: 1000, endMs: 5000 },
      null,
      { startMs: 4000, endMs: 15000 },
    ]);
  });

  it("has no clip for a last line that starts at or after the end of the video", () => {
    expect(songLineClips([1000, 15000], 15000)).toEqual([{ startMs: 1000, endMs: 15000 }, null]);
  });

  it("has no clip for the last line while the length of the video is not known", () => {
    expect(songLineClips([1000, 5000], null)).toEqual([{ startMs: 1000, endMs: 5000 }, null]);
  });
});

describe("songStartProblems", () => {
  it("finds none when every line has a start later than the line before", () => {
    expect(songStartProblems([0, 4200, 9800])).toEqual([]);
  });

  it("names every line with no start, and every line that does not start after the last start before it", () => {
    expect(songStartProblems([1000, null, 900, 2000, 2000, 5000])).toEqual([
      { position: 1, kind: "no-start" },
      { position: 2, kind: "not-after-previous" },
      { position: 4, kind: "not-after-previous" },
    ]);
  });
});
