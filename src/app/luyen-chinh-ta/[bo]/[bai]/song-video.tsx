"use client";

import { useEffect, useRef } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useYoutubePlayer } from "@/components/youtube-player";
import type { SongClip } from "./song-clip";

/**
 * The video of a Song Lesson, which every line is heard from through `song`.
 * It always shows, at least 200 by 200 pixels as YouTube asks of its player
 * (ADR 0009), small enough to leave the line in sight. `blocked` tells the
 * Learner the browser would not play it until they touch the video once.
 */
export function SongVideo({
  song,
  videoId,
  title,
  blocked,
}: {
  song: SongClip;
  videoId: string;
  title: string;
  blocked: boolean;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const { player, failed } = useYoutubePlayer(holder, videoId, `Video bài hát: ${title}`);

  useEffect(() => {
    if (!player) return;
    song.attach(player);
    return () => song.detach();
  }, [song, player]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative aspect-video min-h-[200px] w-full max-w-sm min-w-[200px] overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
        <div ref={holder} className="absolute inset-0 [&>iframe]:size-full" />
        {/* YouTube's player takes some seconds to come: until then the box shows it is on its way. */}
        {!player && !failed && (
          <div role="status" className="absolute inset-0 grid place-items-center">
            <Skeleton className="absolute inset-0 rounded-none" />
            <span className="relative flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
              Đang tải video…
            </span>
          </div>
        )}
        {failed && (
          <p role="alert" className="absolute inset-0 grid place-items-center p-4 text-center text-sm">
            <span>
              <TriangleAlert aria-hidden className="mx-auto mb-2 size-5 text-destructive" />
              Không tải được video. Hãy kiểm tra kết nối mạng rồi tải lại trang.
            </span>
          </p>
        )}
      </div>
      {blocked && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Trình duyệt chưa cho phát. Hãy chạm vào video một lần rồi nghe lại.
        </p>
      )}
    </div>
  );
}
