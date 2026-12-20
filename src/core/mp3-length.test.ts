import { describe, expect, it } from "vitest";
import { mp3LengthMs } from "./mp3-length";
import { silentMp3 } from "./testing";

describe("mp3LengthMs", () => {
  it("adds up the frames of an MP3", () => {
    expect(mp3LengthMs(silentMp3(100))).toBe(2400);
  });

  it("skips an ID3 tag, even one holding what looks like a frame", () => {
    const tag = [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 4, 0xff, 0xfb, 0xa0, 0];
    expect(mp3LengthMs(new Uint8Array([...tag, ...silentMp3(10)]))).toBe(240);
  });

  it("knows no length of what is not an MP3", () => {
    expect(mp3LengthMs(new TextEncoder().encode("uk:female:Good morning."))).toBeNull();
    expect(mp3LengthMs(new Uint8Array())).toBeNull();
  });
});
