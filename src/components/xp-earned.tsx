import { Leaf } from "lucide-react";

/** "+N lá" on a summary, for the XP the Learner just earned; nothing for none. */
export function XpEarned({ xp }: { xp: number }) {
  if (xp === 0) return null;
  return (
    <p className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary tabular-nums">
      <Leaf aria-hidden className="size-4" />+{xp} lá
    </p>
  );
}
