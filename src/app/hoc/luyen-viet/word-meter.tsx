import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * How long a Writing is against its suggested word range: a thin bar with
 * the range shaded on its track, and a line saying what is missing. The
 * track runs a quarter past the high end, so a Writing too long still fits.
 */
export function WordMeter({
  words,
  minWords,
  maxWords,
  className,
}: {
  words: number;
  minWords: number;
  maxWords: number;
  className?: string;
}) {
  const scale = maxWords * 1.25;
  const percent = (n: number) => `${Math.min(n / scale, 1) * 100}%`;
  const over = words > maxWords;
  const enough = words >= minWords && !over;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        role="meter"
        aria-label="Số từ của bài"
        aria-valuemin={0}
        aria-valuemax={maxWords}
        aria-valuenow={Math.min(words, maxWords)}
        aria-valuetext={`${words} từ, gợi ý ${minWords} đến ${maxWords} từ`}
        className="relative h-1.5 overflow-hidden rounded-full bg-muted"
      >
        {/* The suggested range. */}
        <div
          aria-hidden
          className="absolute inset-y-0 bg-foreground/10"
          style={{ left: percent(minWords), width: `calc(${percent(maxWords)} - ${percent(minWords)})` }}
        />
        <div
          aria-hidden
          className={cn(
            "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
            over ? "bg-destructive" : enough ? "bg-foreground" : "bg-muted-foreground",
          )}
          style={{ width: percent(words) }}
        />
      </div>
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground tabular-nums">
        <span>
          <span className="font-medium text-foreground">{words}</span> / {minWords}–{maxWords} từ
        </span>
        <span className={cn("inline-flex items-center gap-1", over && "text-destructive", enough && "text-foreground")}>
          {enough && <Check aria-hidden className="size-3.5" />}
          {over
            ? `Dài hơn gợi ý ${words - maxWords} từ`
            : enough
              ? "Đủ độ dài"
              : `Còn thiếu ${minWords - words} từ`}
        </span>
      </p>
    </div>
  );
}
