import { useSyncExternalStore } from "react";

// Choices the Learner makes on a Dictation Lesson, kept in this browser.

const OFF_ON = [false, true] as const;

/** What each setting can be, and what it is until the Learner changes it. */
const SETTINGS = {
  /** Whether a mistake shows the right word at once, as though they had pressed Hiện đáp án. */
  "reveal-now": { choices: OFF_ON, initial: false },
  /** Whether Nghe cả bài starts again from the first line once it reaches the end. */
  "repeat-lesson": { choices: OFF_ON, initial: false },
  /** Whether Cả bài scrolls to keep the line being played in sight. */
  "follow-line": { choices: OFF_ON, initial: true },
  /** How fast a line plays, 1 being as it was recorded. */
  speed: { choices: [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.25, 1.5], initial: 1 },
  /** How many more times a line plays by itself once it has been heard. */
  "auto-repeats": { choices: [0, 1, 2, 3], initial: 0 },
} as const;

export type DictationSetting = keyof typeof SETTINGS;
export type DictationValue<S extends DictationSetting> = (typeof SETTINGS)[S]["choices"][number];

const STORAGE_PREFIX = "flumii:dictation-";
const storageKey = (setting: DictationSetting) => STORAGE_PREFIX + setting;
const listeners = new Set<() => void>();
/** Choices this browser would not keep: they hold until the page goes. */
const unkept = new Map<DictationSetting, string>();

/** What can be chosen for `setting`. */
export function dictationChoices<S extends DictationSetting>(setting: S): readonly DictationValue<S>[] {
  return SETTINGS[setting].choices;
}

/** A value as it is stored. */
function written(value: boolean | number): string {
  return typeof value === "boolean" ? (value ? "on" : "off") : String(value);
}

function stored(setting: DictationSetting): string | null {
  try {
    return localStorage.getItem(storageKey(setting));
  } catch {
    return null;
  }
}

function read<S extends DictationSetting>(setting: S): DictationValue<S> {
  const chosen = unkept.get(setting) ?? stored(setting);
  return dictationChoices(setting).find((choice) => written(choice) === chosen) ?? SETTINGS[setting].initial;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab may change them too.
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** What `setting` is, kept up to date as the Learner changes it. */
export function useDictationSetting<S extends DictationSetting>(setting: S): DictationValue<S> {
  return useSyncExternalStore<DictationValue<S>>(
    subscribe,
    () => read(setting),
    () => SETTINGS[setting].initial,
  );
}

export function setDictationSetting<S extends DictationSetting>(setting: S, value: DictationValue<S>) {
  try {
    localStorage.setItem(storageKey(setting), written(value));
    unkept.delete(setting);
  } catch {
    unkept.set(setting, written(value));
  }
  listeners.forEach((listener) => listener());
}
