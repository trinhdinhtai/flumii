import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { ListSkeleton } from "@/components/loading";
import type { GrammarMixToDo } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { cn } from "@/lib/utils";
import { LINK_CARD } from "../link-card";

export const metadata: Metadata = { title: "Ôn tập trộn · Ngữ pháp · Flumii" };

/** The groups of Grammar Points easily mistaken for each other, each the way into a Mixed Grammar Run. */
export default function MixedGrammarPage() {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Ôn tập trộn</h1>
        <p className="text-muted-foreground text-pretty">
          Mỗi lượt có 8 câu trộn các điểm ngữ pháp dễ nhầm. Trả lời xong bạn mới biết câu đó thuộc điểm nào.
        </p>
      </header>
      <Suspense fallback={<ListSkeleton />}>
        <Mixes />
      </Suspense>
    </div>
  );
}

async function Mixes() {
  const { learner } = await requireLearner();
  const mixes = await core.grammarMixes(learner.id);
  if (mixes.length === 0) {
    return (
      <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
        Chưa có nhóm nào để ôn. Nhóm sẽ hiện ở đây khi các bài liên quan được đăng.
      </p>
    );
  }
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {mixes.map((mix) => (
        <li key={mix.code} className="grid">
          <MixCard mix={mix} />
        </li>
      ))}
    </ul>
  );
}

/** One group, the whole card a link to a run of it, with how the Learner stands with it. */
function MixCard({ mix: { code, name, suggested, underWay, best } }: { mix: GrammarMixToDo }) {
  const notes = [
    underWay && "Đang làm dở",
    best && `Điểm cao nhất ${best.right}/${best.total}`,
    suggested && "Bạn đã học các bài liên quan",
  ].filter((note) => note !== false && note !== null);
  return (
    <Link href={`/ngu-phap/on-tap-tron/${code}`} className={cn(LINK_CARD, "hover:ring-primary/50")}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-lg leading-snug font-semibold text-pretty">{name}</span>
        <span className="text-sm text-muted-foreground text-pretty tabular-nums">
          {notes.length > 0 ? notes.join(" · ") : "Chưa làm lượt nào"}
        </span>
      </span>
      <ArrowRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}
