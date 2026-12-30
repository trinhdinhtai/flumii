import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, RotateCcw, Shuffle, type LucideIcon } from "lucide-react";
import { GrammarPathSkeleton } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { cn } from "@/lib/utils";
import { LessonPath } from "./lesson-path";
import { LINK_CARD } from "./link-card";

export const metadata: Metadata = { title: "Ngữ pháp · Flumii" };

export default function GrammarPage() {
  return (
    <div className="flex w-full max-w-7xl flex-col gap-6">
      <Suspense fallback={<GrammarPathSkeleton />}>
        <GrammarPath />
      </Suspense>
    </div>
  );
}

/**
 * The published Grammar Lessons as one path, easiest level first, under what
 * the page is for, the way into Grammar Review while an exercise is due, and
 * the way to Mixed Grammar Runs while there is a group to mix.
 */
async function GrammarPath() {
  const { learner } = await requireLearner();
  const [path, due, mixes, tests] = await Promise.all([
    core.grammarPath(learner.id),
    core.grammarReviewDue(learner.id),
    core.grammarMixes(learner.id),
    core.placementTests(learner.id),
  ]);

  return (
    <>
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
        <p className="text-muted-foreground text-pretty">
          Mọi cấu trúc bạn sẽ gặp trong tiếng Anh thực tế, từ cơ bản đến nâng cao — có công thức, câu ví dụ và bài tập
          chấm ngay.
        </p>
      </header>

      {(due > 0 || mixes.length > 0) && (
        <div className="grid max-w-5xl gap-3 lg:grid-cols-2">
          {due > 0 && (
            <PracticeCard
              href="/ngu-phap/on-cau-sai"
              icon={RotateCcw}
              title={`Ôn câu sai: ${due} câu đến hạn`}
              description="Làm lại những câu bạn từng trả lời sai để nhớ lâu hơn."
            />
          )}
          {mixes.length > 0 && (
            <PracticeCard
              href="/ngu-phap/on-tap-tron"
              icon={Shuffle}
              title="Ôn tập trộn"
              description={`Luyện phân biệt các điểm dễ nhầm, ví dụ “${mixes[0].name}”`}
            />
          )}
        </div>
      )}

      {path.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
          Chưa có bài ngữ pháp nào. Bài mới sẽ hiện ở đây khi được đăng.
        </p>
      ) : (
        <LessonPath path={path} tests={tests} />
      )}
    </>
  );
}

/** The way into a kind of practice that is of no one lesson, the whole card a link. */
function PracticeCard({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className={cn(LINK_CARD, "hover:ring-primary/50")}>
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-lg leading-snug font-semibold tabular-nums">{title}</span>
        <span className="text-sm text-muted-foreground text-pretty">{description}</span>
      </span>
      <ArrowRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}
