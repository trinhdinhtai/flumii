import { useSyncExternalStore } from "react";

// Whether the app makes sounds on its own: the tones for right and wrong
// answers and a Word read out as it shows. The Learner sets it in Cài đặt;
// the choice stays in this browser.

// Named for the first sound it covered; kept so earlier choices still hold.
const STORAGE_KEY = "flumii:feedback-sound";
const listeners = new Set<() => void>();

/** Whether sounds are on, as the Learner last set them. */
export function soundOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab may change it too.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether sounds are on, kept up to date as the Learner changes it. */
export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribe, soundOn, () => true);
}

export function setSoundOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    // Without storage the choice cannot be kept.
  }
  listeners.forEach((listener) => listener());
}
