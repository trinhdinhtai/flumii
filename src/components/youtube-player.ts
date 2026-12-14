"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** What YouTube's player is doing, as getPlayerState and onStateChange tell it. */
export const YOUTUBE_STATE = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const;

/** What YouTube's player tells of itself: its new state, or the code of an error. */
type YoutubeEvents = { onStateChange: { data: number }; onError: { data: number } };

/** The part of YouTube's IFrame Player API the pages use. */
export type YoutubePlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  getPlaybackRate(): number;
  addEventListener<E extends keyof YoutubeEvents>(event: E, listener: (event: YoutubeEvents[E]) => void): void;
  removeEventListener<E extends keyof YoutubeEvents>(event: E, listener: (event: YoutubeEvents[E]) => void): void;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
};

type YoutubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: () => void };
    },
  ) => YoutubePlayer;
};

declare global {
  interface Window {
    YT?: YoutubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YoutubeApi> | null = null;

/** YouTube's IFrame Player API, its script loaded once for the page; tried again after it failed. */
function loadYoutubeApi(): Promise<YoutubeApi> {
  api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      script.remove();
      api = null;
      reject(new Error("YouTube's IFrame Player API did not load"));
    };
    document.head.append(script);
  });
  return api;
}

/**
 * YouTube's own player for `videoId`, put inside the element `ref` points
 * to and named `title` for screen readers, so a page can play and seek it.
 * `player` is null until it is ready; `failed` says YouTube's script did
 * not load.
 */
export function useYoutubePlayer(
  ref: RefObject<HTMLElement | null>,
  videoId: string,
  title: string,
): { player: YoutubePlayer | null; failed: boolean } {
  const [player, setPlayer] = useState<YoutubePlayer | null>(null);
  const [failed, setFailed] = useState(false);
  const playerRef = useRef<YoutubePlayer | null>(null);

  useEffect(() => {
    let gone = false;
    loadYoutubeApi().then(
      (yt) => {
        if (gone || !ref.current) return;
        const holder = document.createElement("div");
        ref.current.replaceChildren(holder);
        playerRef.current = new yt.Player(holder, {
          videoId,
          playerVars: { rel: 0, playsinline: 1 },
          events: {
            onReady: () => {
              if (gone || !playerRef.current) return;
              playerRef.current.getIframe().title = title;
              setPlayer(playerRef.current);
            },
          },
        });
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      setPlayer(null);
      setFailed(false);
    };
  }, [ref, videoId, title]);

  return { player, failed };
}
