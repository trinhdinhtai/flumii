import type { ReactNode } from "react";
import { ProgressRing } from "@/components/progress-ring";
import { Separator } from "@/components/ui/separator";

/**
 * The top of a page over some Curated Decks, a level or a Course: a ring of
 * the Words learned, the title, then Từ đã học and Chủ đề đã xong. What to
 * do next, such as Tiếp tục, goes in `children`, beside it on a wide page.
 */
export function ProgressHeader({
  title,
  label,
  progress,
  children,
}: {
  /** The page's heading. */
  title: ReactNode;
  /** What the ring measures, for screen readers. */
  label: string;
  progress: { wordCount: number; learnedCount: number; topicCount: number; doneCount: number };
  children?: ReactNode;
}) {
  const { wordCount, learnedCount, topicCount, doneCount } = progress;
  return (
    <header className="flex flex-col gap-4 @xl:flex-row @xl:items-center @xl:justify-between">
      {/* A ring stays compact where a bar would cross a wide page as a sliver. */}
      <div className="flex items-center gap-4">
        <ProgressRing
          value={learnedCount}
          max={wordCount}
          label={label}
          valueText={`${learnedCount}/${wordCount} từ đã học, ${doneCount}/${topicCount} chủ đề đã xong`}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
          <div className="flex gap-4">
            <CountFigure done={learnedCount} total={wordCount} label="Từ đã học" />
            <Separator orientation="vertical" />
            <CountFigure done={doneCount} total={topicCount} label="Chủ đề đã xong" />
          </div>
        </div>
      </div>
      {children}
    </header>
  );
}

/** One figure: how many of how many, over what it counts. */
function CountFigure({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <p className="flex flex-col">
      <span className="text-xl font-semibold tabular-nums">
        {done}
        <span className="text-sm font-normal text-muted-foreground">/{total}</span>
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </p>
  );
}
