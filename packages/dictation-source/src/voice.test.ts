import { describe, expect, it } from "vitest";
import { likelyVoice, medianPitch, RATE } from "./voice";

/** A second of a voice-like tone at `hz`: a fundamental with two weaker harmonics. */
function tone(hz: number, amplitude = 8000): Int16Array {
  const samples = new Int16Array(RATE);
  for (let i = 0; i < samples.length; i++) {
    const t = (2 * Math.PI * hz * i) / RATE;
    samples[i] = Math.round(amplitude * (Math.sin(t) + 0.5 * Math.sin(2 * t) + 0.25 * Math.sin(3 * t)) * 0.6);
  }
  return samples;
}

describe("medianPitch", () => {
  it.each([110, 190, 260])("finds a tone of %d Hz", (hz) => {
    expect(medianPitch(tone(hz))).toBeCloseTo(hz, -1);
  });

  it("is null for silence", () => {
    expect(medianPitch(new Int16Array(RATE))).toBeNull();
    expect(medianPitch(tone(200, 100))).toBeNull();
  });
});

describe("likelyVoice", () => {
  it("takes a low voice for a man's and a higher one for a woman's", () => {
    expect(likelyVoice(110)).toBe("male");
    expect(likelyVoice(205)).toBe("female");
    expect(likelyVoice(null)).toBeNull();
  });
});
