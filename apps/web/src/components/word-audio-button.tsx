"use client";

import { Volume2Icon } from "lucide-react";
import { useEffect } from "react";
import type { Accent } from "@flumii/core";
import { Button } from "@/components/ui/button";
import { soundOn } from "@/components/sound-setting";

/** The player for audio not loaded ahead, made on first use. */
let player: HTMLAudioElement | undefined;
/** Audio loaded ahead by preloadAudio, by url, least recently wanted first. */
const loaded = new Map<string, HTMLAudioElement>();
/** How many files stay loaded ahead: a browser allows only so many players. */
const MAX_LOADED = 24;
/** The player that played last, cut off when another one starts. */
let current: HTMLAudioElement | undefined;
/**
 * Seconds of silence Google TTS puts before a Word, skipped so it is heard
 * the moment it is clicked. Measured at 0.088 s or more; this leaves margin.
 */
const LEAD_IN = 0.07;

/**
 * Starts loading `urls`, so playAudio can play them without waiting on the
 * network. Only the most recently wanted MAX_LOADED stay loaded. A browser
 * that loads nothing ahead, as iOS Safari, just loads on play.
 */
export function preloadAudio(urls: Iterable<string>) {
  for (const url of urls) {
    const sound = loaded.get(url);
    loaded.delete(url);
    loaded.set(url, sound ?? Object.assign(new Audio(), { preload: "auto", src: url }));
  }
  for (const [url, sound] of loaded) {
    if (loaded.size <= MAX_LOADED) break;
    if (sound === current) continue;
    loaded.delete(url);
    sound.removeAttribute("src");
    sound.load();
  }
}

/**
 * Plays `url`, cutting off any other audio playAudio was playing. While
 * `url` is still playing, clicking again does nothing, so quick clicks do
 * not make it stutter. A file that will not play is left silent.
 */
export function playAudio(url: string) {
  const sound = loaded.get(url) ?? (player ??= new Audio());
  if (current && current !== sound) current.pause();
  current = sound;
  if (sound.src === url && !sound.paused && !sound.ended) return;
  if (sound.src !== url) sound.src = url;
  sound.currentTime = LEAD_IN;
  sound.play().catch(() => {});
}

/** Says a Word's term in `accent`, unless the Learner turned sounds off or it has no audio there. */
export function sayWord(word: { audioUk: string | null; audioUs: string | null }, accent: Accent) {
  const url = accent === "uk" ? word.audioUk : word.audioUs;
  if (url && soundOn()) playAudio(url);
}

/**
 * Plays a Word's term in the accent the Learner chose in Cài đặt, and with
 * `autoPlay` also as soon as it shows, unless the Learner turned sounds off.
 * A click still plays it. Shows nothing while the Word has no audio in that
 * accent.
 */
export function WordAudioButton({
  word,
  accent,
  autoPlay = false,
  className,
}: {
  word: { audioUk: string | null; audioUs: string | null };
  accent: Accent;
  autoPlay?: boolean;
  className?: string;
}) {
  const url = accent === "uk" ? word.audioUk : word.audioUs;
  useEffect(() => {
    if (autoPlay) sayWord(word, accent);
    // The Word's audio is its url; the object itself may be new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, url]);
  if (!url) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      className={className}
      aria-label={accent === "uk" ? "Nghe giọng Anh-Anh" : "Nghe giọng Anh-Mỹ"}
      onClick={() => playAudio(url)}
    >
      <Volume2Icon />
    </Button>
  );
}
