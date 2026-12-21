/**
 * The YouTube video a Song Lesson is heard from, in YouTube's own player,
 * which must stay visible (ADR 0009).
 */
export function SongVideo({ videoId, title }: { videoId: string; title: string }) {
  return (
    <div className="aspect-video overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
      <iframe
        src={`https://www.youtube.com/embed/${videoId}?rel=0`}
        // An iframe's title names it for screen readers; it shows no hover hint.
        title={`Video bài hát: ${title}`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="size-full"
      />
    </div>
  );
}
