import { WebHaptics } from "web-haptics";
import { soundOn } from "@/components/sound-setting";

// How an answer went, felt and heard: a haptic tap on phones, and short
// tones made with Web Audio so there is no file to load. The tones follow
// the sound setting in Cài đặt; the taps make no noise, so they do not.

export type FeedbackSound = "right" | "wrong" | "done";

/** Each sound's notes: frequency in Hz, start and length in seconds. */
const NOTES: Record<FeedbackSound, [number, number, number][]> = {
  right: [
    [880, 0, 0.12],
    [1318.5, 0.08, 0.22],
  ],
  wrong: [
    [233.1, 0, 0.16],
    [185, 0.12, 0.26],
  ],
  done: [
    [523.3, 0, 0.14],
    [659.3, 0.11, 0.14],
    [784, 0.22, 0.14],
    [1046.5, 0.33, 0.4],
  ],
};

/** The tap each sound is felt as: two light taps for right and done, three sharp ones for wrong. */
const HAPTICS = { right: "success", wrong: "error", done: "success" } as const;

/** The one audio context every sound shares, made on first use. */
let context: AudioContext | undefined;
/** The one haptics player, made on first use. */
let haptics: WebHaptics | undefined;

/**
 * Readies the tones while the Learner is tapping or pressing a key, for an
 * answer whose sound plays only once the server has graded it: Safari lets
 * no sound begin after the tap is over.
 */
export function readyFeedback() {
  if (!soundOn()) return;
  try {
    runningContext();
  } catch {
    // No Web Audio here.
  }
}

/** The shared audio context, made if need be and told to run. */
function runningContext(): AudioContext {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

/**
 * Taps a phone for `sound`, on Android with the Vibration API and on iOS
 * through the tap of a switch control, then plays it unless the Learner
 * turned sounds off. A browser that can do neither stays still and silent.
 */
export function playFeedback(sound: FeedbackSound) {
  try {
    haptics ??= new WebHaptics();
    haptics.trigger(HAPTICS[sound]).catch(() => {});
  } catch {
    // No haptics here.
  }
  if (!soundOn()) return;
  try {
    const context = runningContext();
    const now = context.currentTime;
    for (const [frequency, start, length] of NOTES[sound]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = sound === "wrong" ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      const at = now + start;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
    }
  } catch {
    // No Web Audio here.
  }
}
