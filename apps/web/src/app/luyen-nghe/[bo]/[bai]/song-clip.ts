import type { SongLineToHear } from "@flumii/core";
import { YOUTUBE_STATE, type YoutubePlayer } from "@/components/youtube-player";

/**
 * What the players of a Dictation Lesson use of an <audio>: a line's audio
 * file, or a clip of a Song Lesson's video, plays the same way through it.
 */
export type LineSound = Pick<
  HTMLAudioElement,
  | "play"
  | "pause"
  | "load"
  | "paused"
  | "ended"
  | "currentTime"
  | "duration"
  | "playbackRate"
  | "defaultPlaybackRate"
  | "addEventListener"
  | "removeEventListener"
> & {
  /** Why it would not play last time; null when it played. */
  readonly error: object | null;
};

/** The speeds YouTube's player plays at that Dictation offers. */
export const SONG_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;

/** The speed of SONG_SPEEDS nearest `speed`. */
export function songSpeed(speed: number): number {
  return SONG_SPEEDS.reduce((best, each) => (Math.abs(each - speed) < Math.abs(best - speed) ? each : best));
}

/** How often a clip being played checks how far it has got. */
const TICK_MS = 50;
/** How long a play may wait for the video to start before it is taken as refused by the browser. */
const START_WAIT_MS = 5000;
/** How long after a pause the video starting is taken as a play asked for before it, to be undone. */
const LATE_START_MS = 1000;
/** How far before a clip's start the video may be once it has gone there, as YouTube seeks to a keyframe. */
const SEEK_SLACK_MS = 300;

/** Why a clip would not play: YouTube's code of the error. */
type SoundError = { code: number; message: string };

/**
 * A clip of a Song Lesson's video, played through YouTube's own player as
 * an <audio> plays a line's file: from its start to the start of the next
 * line, or to the end of the video for the last one. Its time counts from
 * the clip's start; it fires play, pause, ended, timeupdate, durationchange,
 * ratechange and error as an <audio> does.
 *
 * Until YouTube's player is ready, a play waits for it. A play the browser
 * refuses, as a phone does before the Learner has touched the page, is
 * rejected with NotAllowedError, and one whose video will not play with
 * NotSupportedError.
 */
export class SongClip extends EventTarget implements LineSound {
  paused = true;
  ended = false;
  error: SoundError | null = null;
  defaultPlaybackRate = 1;

  #player: YoutubePlayer | null = null;
  #clip: SongLineToHear | null = null;
  #rate = 1;
  /** Where in the clip it plays from next, in milliseconds. */
  #from = 0;
  /** Whether the video has reached the clip since it was told to go there, so its time can be trusted. */
  #arrived = false;
  #ticking: number | null = null;
  #waiting: number | null = null;
  #start: { resolve: () => void; reject: (error: DOMException) => void } | null = null;
  /** When it was last paused here, rather than from the video. */
  #pausedAt = -Infinity;

  /** Plays through `player`, once it is ready; anything already asked of it starts then. */
  attach(player: YoutubePlayer) {
    this.#player = player;
    player.addEventListener("onStateChange", this.#onState);
    player.addEventListener("onError", this.#onError);
    player.setPlaybackRate(this.#rate);
    this.dispatchEvent(new Event("durationchange"));
    if (this.#start) this.#go();
  }

  /** Stops playing through the player, which is going. */
  detach() {
    this.pause();
    this.#player?.removeEventListener("onStateChange", this.#onState);
    this.#player?.removeEventListener("onError", this.#onError);
    this.#player = null;
  }

  get clip(): SongLineToHear | null {
    return this.#clip;
  }

  /** Puts another clip in place, stopped at its start; the same clip again changes nothing. */
  set clip(clip: SongLineToHear | null) {
    if (clip?.startMs === this.#clip?.startMs && clip?.endMs === this.#clip?.endMs) return;
    this.pause();
    this.#clip = clip;
    this.#from = 0;
    this.ended = false;
    this.dispatchEvent(new Event("emptied"));
    this.dispatchEvent(new Event("durationchange"));
  }

  /** How long the clip is, in seconds; NaN while not known. */
  get duration(): number {
    if (!this.#clip) return NaN;
    const endMs = this.#clip.endMs ?? (this.#player ? this.#player.getDuration() * 1000 : 0);
    return endMs > this.#clip.startMs ? (endMs - this.#clip.startMs) / 1000 : NaN;
  }

  /** How far into the clip it has got, in seconds. */
  get currentTime(): number {
    if (!this.#clip) return 0;
    if (this.paused || !this.#player || !this.#arrived) return this.#from / 1000;
    return Math.max(0, this.#player.getCurrentTime() * 1000 - this.#clip.startMs) / 1000;
  }

  set currentTime(seconds: number) {
    this.#from = Math.max(0, seconds * 1000);
    this.ended = false;
    if (!this.paused) this.#seek();
  }

  get playbackRate(): number {
    return this.#rate;
  }

  /** Plays at the speed YouTube offers nearest `rate`. */
  set playbackRate(rate: number) {
    const nearest = songSpeed(rate);
    if (nearest === this.#rate) return;
    this.#rate = nearest;
    this.#player?.setPlaybackRate(nearest);
    this.dispatchEvent(new Event("ratechange"));
  }

  /** Lets a clip that would not play be tried again. */
  load() {
    this.error = null;
  }

  play(): Promise<void> {
    if (!this.#clip) return Promise.reject(new DOMException("No clip to play", "NotSupportedError"));
    this.#refuseStart("AbortError");
    if (this.ended) this.#from = 0;
    this.ended = false;
    const started = new Promise<void>((resolve, reject) => (this.#start = { resolve, reject }));
    if (this.paused) {
      this.paused = false;
      this.dispatchEvent(new Event("play"));
    }
    if (this.#player) this.#go();
    return started;
  }

  pause() {
    this.#refuseStart("AbortError");
    if (this.paused) return;
    this.#from = this.currentTime * 1000;
    this.#stop();
    this.#pausedAt = performance.now();
    this.#player?.pauseVideo();
    this.dispatchEvent(new Event("pause"));
  }

  /** Goes to where the clip plays from, plays, and waits for the video to start. */
  #go() {
    this.#seek();
    this.#player!.playVideo();
    this.#ticking ??= window.setInterval(this.#tick, TICK_MS);
    if (this.#waiting !== null) window.clearTimeout(this.#waiting);
    this.#waiting = window.setTimeout(() => {
      this.#waiting = null;
      if (!this.#start) return;
      this.#refuseStart("NotAllowedError");
      this.#stop();
      this.#pausedAt = performance.now();
      this.#player?.pauseVideo();
      this.dispatchEvent(new Event("pause"));
    }, START_WAIT_MS);
  }

  #seek() {
    this.#arrived = false;
    this.#player?.seekTo((this.#clip!.startMs + this.#from) / 1000, true);
  }

  /** Stops checking the time, as the clip is no longer playing. */
  #stop() {
    this.paused = true;
    if (this.#ticking !== null) window.clearInterval(this.#ticking);
    this.#ticking = null;
  }

  /** Rejects the play waiting to start, for the reason `name`. */
  #refuseStart(name: string) {
    if (this.#waiting !== null) window.clearTimeout(this.#waiting);
    this.#waiting = null;
    this.#start?.reject(new DOMException("The clip did not start", name));
    this.#start = null;
  }

  #tick = () => {
    const clip = this.#clip;
    if (!clip || !this.#player) return;
    const atMs = this.#player.getCurrentTime() * 1000;
    // Just after a seek the player may still give the time it was at.
    if (!this.#arrived) {
      const endMs = clip.endMs ?? Infinity;
      if (atMs < clip.startMs + this.#from - SEEK_SLACK_MS || atMs >= endMs) return;
      this.#arrived = true;
    }
    this.dispatchEvent(new Event("timeupdate"));
    if (clip.endMs !== null && atMs >= clip.endMs) this.#finish();
  };

  /** The clip has played to its end: it stops there, as an <audio> does. */
  #finish() {
    this.#stop();
    this.#from = 0;
    this.ended = true;
    this.#player?.pauseVideo();
    this.dispatchEvent(new Event("timeupdate"));
    this.dispatchEvent(new Event("pause"));
    this.dispatchEvent(new Event("ended"));
  }

  #onState = ({ data }: { data: number }) => {
    if (data === YOUTUBE_STATE.buffering && this.#waiting !== null) {
      // Loading is slow, not refused: it starts once loaded.
      window.clearTimeout(this.#waiting);
      this.#waiting = null;
    } else if (data === YOUTUBE_STATE.playing) {
      if (this.#waiting !== null) window.clearTimeout(this.#waiting);
      this.#waiting = null;
      this.#start?.resolve();
      this.#start = null;
      // A play asked for before a pause, starting late, stays paused.
      if (this.paused && performance.now() - this.#pausedAt < LATE_START_MS) this.#player?.pauseVideo();
      // Played from the video itself, as a phone needs the first time: it plays on as heard.
      else if (this.paused) {
        this.paused = false;
        this.ended = false;
        this.#ticking ??= window.setInterval(this.#tick, TICK_MS);
        this.dispatchEvent(new Event("play"));
      }
    } else if (data === YOUTUBE_STATE.ended && !this.paused) {
      this.#finish();
    } else if (data === YOUTUBE_STATE.paused && !this.paused && !this.#start) {
      // Paused from the video itself.
      this.pause();
    }
  };

  #onError = ({ data }: { data: number }) => {
    this.error = { code: data, message: `YouTube's player failed with error ${data}` };
    this.#refuseStart("NotSupportedError");
    if (!this.paused) {
      this.#stop();
      this.dispatchEvent(new Event("pause"));
    }
    this.dispatchEvent(new Event("error"));
  };
}
