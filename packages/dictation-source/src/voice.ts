import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** The sample rate audio is measured at. */
export const RATE = 16_000;

const FRAME = 1024;
const HOP = 512;
/** Frames quieter than this, as root mean square, are silence or breath and are not measured. */
const QUIET = 500;
/** The pitches a speaking voice can have, in Hz. */
const LOWEST = 70;
const HIGHEST = 400;
/** Below this median pitch, in Hz, a voice is taken to be a man's. */
const MALE_BELOW = 165;

/**
 * The median pitch of the voiced frames of `samples`, mono at RATE, in Hz,
 * found by autocorrelation; null when no frame is voiced.
 */
export function medianPitch(samples: Int16Array): number | null {
  const pitches: number[] = [];
  const minLag = Math.floor(RATE / HIGHEST);
  const maxLag = Math.floor(RATE / LOWEST);
  const frame = new Float64Array(FRAME);
  for (let start = 0; start + FRAME <= samples.length; start += HOP) {
    let mean = 0;
    for (let i = 0; i < FRAME; i++) mean += samples[start + i]!;
    mean /= FRAME;
    let energy = 0;
    for (let i = 0; i < FRAME; i++) {
      frame[i] = samples[start + i]! - mean;
      energy += frame[i]! * frame[i]!;
    }
    if (Math.sqrt(energy / FRAME) < QUIET) continue;
    let bestLag = minLag;
    let best = -Infinity;
    for (let lag = minLag; lag < maxLag; lag++) {
      let sum = 0;
      for (let i = 0; i + lag < FRAME; i++) sum += frame[i]! * frame[i + lag]!;
      if (sum > best) [best, bestLag] = [sum, lag];
    }
    if (best > 0.5 * energy) pitches.push(RATE / bestLag);
  }
  if (pitches.length === 0) return null;
  pitches.sort((a, b) => a - b);
  const middle = pitches.length >> 1;
  return pitches.length % 2 ? pitches[middle]! : (pitches[middle - 1]! + pitches[middle]!) / 2;
}

/** The voice a median pitch most likely belongs to. */
export function likelyVoice(pitch: number | null): "male" | "female" | null {
  if (pitch === null) return null;
  return pitch < MALE_BELOW ? "male" : "female";
}

/** The audio of `file` as mono samples at RATE, decoded by ffmpeg, which must be on the PATH. */
export async function decodeAudio(file: string): Promise<Int16Array> {
  const { stdout } = await promisify(execFile)(
    "ffmpeg",
    ["-v", "quiet", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"],
    { encoding: "buffer", maxBuffer: 1 << 28 },
  );
  return new Int16Array(stdout.buffer, stdout.byteOffset, stdout.byteLength >> 1);
}
