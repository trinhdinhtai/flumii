import type * as React from "react";
import { cn } from "@/lib/utils";

const SIZE = 64;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * How far along something is, as a ring with the share in its middle:
 * compact where a bar would stretch across a wide page as a thin sliver.
 */
export function ProgressRing({
  value,
  max,
  label,
  valueText,
  size = "md",
  className,
}: {
  value: number;
  max: number;
  /** What the ring measures, for screen readers. */
  label: string;
  /** How screen readers read the value, such as "36/878 từ đã học". */
  valueText: string;
  /** md heads a page; sm sits on a card. */
  size?: "sm" | "md";
  className?: string;
}) {
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  // Rounded down, so 100% means all of it; a start shows as under 1%.
  const percent = Math.floor(share * 100);
  const shown = value > 0 && percent === 0 ? "<1" : String(percent);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      className={cn(
        "relative grid shrink-0 place-items-center",
        size === "md" ? "size-18" : "size-12",
        className,
      )}
    >
      <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90">
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-muted"
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - share)}
          // Fills up from empty as it shows, the page's one moment of motion;
          // still under reduced motion.
          style={{ "--ring-empty": CIRCUMFERENCE } as React.CSSProperties}
          // A round cap would show a dot at 0%.
          className={cn("stroke-primary motion-safe:animate-ring-fill", share === 0 && "hidden")}
        />
      </svg>
      <span
        aria-hidden
        className={cn("font-semibold tabular-nums", size === "md" ? "text-sm" : "text-xs")}
      >
        {shown}%
      </span>
    </div>
  );
}
