import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import type { SongLineToHear } from "@flumii/core";
import { setDictationSetting, useDictationSetting, type DictationValue } from "./dictation-settings";
import type { LineSound, SongClip } from "./song-clip";

/** The pause before a line plays again by itself. */
const REPEAT_GAP_MS = 1000;

/**
 * Plays the Dictation Line in `player`, at the Learner's speed: the <audio>
 * of the line, or for a Song Lesson the clip of `song`'s video that is
 * `clip`. The first time a line is heard it plays again by itself as often
 * as they chose, a second apart; that ends once they leave the line or
 * press to hear it again.
 */
export function useLinePlayer(song: SongClip | null, clip: SongLineToHear | null) {
  const audio = useRef<HTMLAudioElement>(null);
  const clipRef = useRef<LineSound | null>(song);
  const player: RefObject<LineSound | null> = song ? clipRef : audio;
  const speed = useDictationSetting("speed");
  const autoRepeats = useDictationSetting("auto-repeats");
  /** Whether the Learner has pressed play: from then on a new line plays by itself. */
  const [started, setStarted] = useState(false);
  /** Whether the line's audio would not load. */
  const [failed, setFailed] = useState(false);
  /** Whether the browser would not play until the Learner touches the page, or a song's video. */
  const [blocked, setBlocked] = useState(false);
  /** Whether the line has been heard, so that pressing again plays it just once. */
  const heard = useRef(false);
  /** How many more times the line plays by itself. */
  const repeatsLeft = useRef(0);
  /** The timer of the next of those, while it waits. */
  const nextRepeat = useRef<number | null>(null);
  /**
   * Whether what plays is this line, played here: a song's video is shared
   * with Cả bài, whose clips are no business of this line.
   */
  const playingHere = useRef(false);

  // The default too: the browser goes back to it whenever another line loads.
  useEffect(() => {
    const sound = song ?? audio.current;
    if (!sound) return;
    sound.defaultPlaybackRate = speed;
    sound.playbackRate = speed;
  }, [song, speed]);

  // A song's clip shows the line's length before it plays; Cả bài may have played another.
  useEffect(() => {
    if (song) song.clip = clip;
  }, [song, clip]);

  const ended = useEffectEvent(() => playingHere.current && onEnded());
  const errored = useEffectEvent(() => playingHere.current && fail());
  // Played from the video itself, a song needs no more telling to touch it.
  const played = useEffectEvent(() => setBlocked(false));
  // Next keeps a page left behind in the document, hidden, where its audio
  // would go on playing.
  useEffect(() => {
    const sound = song ?? audio.current;
    if (!sound) return;
    const onEnd = () => ended();
    const onError = () => errored();
    const onPlay = () => played();
    sound.addEventListener("ended", onEnd);
    sound.addEventListener("error", onError);
    sound.addEventListener("play", onPlay);
    return () => {
      sound.removeEventListener("ended", onEnd);
      sound.removeEventListener("error", onError);
      sound.removeEventListener("play", onPlay);
      stopWaiting();
      sound.pause();
    };
  }, [song]);

  function stopWaiting() {
    if (nextRepeat.current !== null) window.clearTimeout(nextRepeat.current);
    nextRepeat.current = null;
  }

  /** Nothing was heard, so trying again repeats the line as the first time. */
  function fail() {
    heard.current = false;
    setFailed(true);
  }

  /** Plays the line from its start, loading it again if that failed before. */
  function play() {
    stopWaiting();
    const sound = player.current;
    if (!sound) return;
    if (song) song.clip = clip;
    if (sound.error) sound.load();
    sound.currentTime = 0;
    playingHere.current = true;
    setBlocked(false);
    sound.play().catch((error: unknown) => {
      if (!(error instanceof DOMException)) return;
      if (error.name === "NotSupportedError") fail();
      // Nothing is heard until the Learner does something on the page, which
      // Ctrl alone does not count as: the line still waits for its first play.
      else if (error.name === "NotAllowedError") {
        heard.current = false;
        setStarted(false);
        setBlocked(true);
      }
      // Any other reason, such as another line taking over, is no fault of the file.
    });
  }

  /** Plays the line for the Learner, who pressed to hear it. */
  function listen() {
    repeatsLeft.current = heard.current ? 0 : autoRepeats;
    heard.current = true;
    setStarted(true);
    setFailed(false);
    play();
  }

  /** Plays a line just shown, unless the Learner has yet to press play. */
  function playNewLine() {
    if (started) listen();
  }

  /** Falls silent and forgets how the line went, as the Learner leaves it or goes to Cả bài. */
  function leaveLine() {
    stopWaiting();
    player.current?.pause();
    playingHere.current = false;
    repeatsLeft.current = 0;
    heard.current = false;
    setFailed(false);
    setBlocked(false);
  }

  /** Back on the line from Cả bài: a song's clip is the line's again, to show its length. */
  function backToLine() {
    if (song) song.clip = clip;
  }

  function onEnded() {
    if (repeatsLeft.current === 0) return;
    nextRepeat.current = window.setTimeout(() => {
      nextRepeat.current = null;
      // The Learner may have chosen no more repeats while it waited.
      if (repeatsLeft.current === 0) return;
      repeatsLeft.current -= 1;
      play();
    }, REPEAT_GAP_MS);
  }

  /** Counts afresh: from the line if it is being heard, or else from the next press. */
  function chooseAutoRepeats(count: DictationValue<"auto-repeats">) {
    setDictationSetting("auto-repeats", count);
    repeatsLeft.current = count;
    if (player.current?.paused && nextRepeat.current === null) heard.current = false;
  }

  return {
    /** The <audio> of the line; for a Song Lesson, its clip. */
    player,
    /** Goes on the <audio> of a line that is not a song's. */
    audio,
    started,
    failed,
    blocked,
    listen,
    playNewLine,
    leaveLine,
    backToLine,
    chooseAutoRepeats,
  };
}
