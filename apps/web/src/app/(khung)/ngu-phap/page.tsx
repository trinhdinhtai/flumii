import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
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
 * the page is for and the way into Grammar Review while an exercise is due.
 */
async function GrammarPath() {
  const { learner } = await requireLearner();
  const [path, due] = await Promise.all([core.grammarPath(learner.id), core.grammarReviewDue(learner.id)]);

  return (
    <>
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
        <p className="text-muted-foreground text-pretty">
          Mọi cấu trúc bạn sẽ gặp trong tiếng Anh thực tế, từ cơ bản đến nâng cao — có công thức, câu ví dụ và bài tập
          chấm ngay.
        </p>
      </header>

      {due > 0 && <ReviewCard due={due} />}

      {path.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
          Chưa có bài ngữ pháp nào. Bài mới sẽ hiện ở đây khi được đăng.
        </p>
      ) : (
        <LessonPath path={path} />
      )}
    </>
  );
}

/** The way into Grammar Review, the whole card a link, with how many exercises are due. */
function ReviewCard({ due }: { due: number }) {
  return (
    <Link href="/ngu-phap/on-cau-sai" className={cn(LINK_CARD, "max-w-2xl hover:ring-primary/50")}>
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <RotateCcw className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-lg leading-snug font-semibold tabular-nums">Ôn câu sai: {due} câu đến hạn</span>
        <span className="text-sm text-muted-foreground text-pretty">Làm lại những câu bạn từng trả lời sai để nhớ lâu hơn.</span>
      </span>
      <ArrowRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}
