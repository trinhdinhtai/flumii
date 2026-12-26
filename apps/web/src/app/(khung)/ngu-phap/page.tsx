import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { GrammarPathSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LessonPath } from "./lesson-path";

export const metadata: Metadata = { title: "Ngữ pháp · Flumii" };

export default function GrammarPage() {
  return (
    <div className="flex w-full max-w-6xl flex-col gap-10">
      <Suspense fallback={<GrammarPathSkeleton />}>
        <GrammarPath />
      </Suspense>
    </div>
  );
}

/**
 * The published Grammar Lessons as one path, easiest level first: a header
 * whose one action opens the first lesson, then the path itself.
 */
async function GrammarPath() {
  const { learner } = await requireLearner();
  const path = await core.grammarPath(learner.id);
  const count = path.reduce((sum, { lessons }) => sum + lessons.length, 0);
  const first = path[0]?.lessons[0];

  return (
    <>
      <header className="flex flex-col gap-6">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
          <p className="text-muted-foreground text-pretty">
            Mọi cấu trúc bạn sẽ gặp trong tiếng Anh thực tế, từ cơ bản đến nâng cao — có công thức, câu ví dụ và bài
            tập chấm ngay.
          </p>
        </div>
        {first && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href={`/ngu-phap/${first.slug}`} className={cn(buttonVariants({ size: "lg" }), "group h-11 px-5")}>
              Bắt đầu từ bài 1
              <ArrowRight
                aria-hidden
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
            <p className="text-sm text-muted-foreground tabular-nums">
              {count} bài, {path.length} trình độ
            </p>
          </div>
        )}
      </header>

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
