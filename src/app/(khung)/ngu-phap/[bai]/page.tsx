import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BoldText } from "@/components/bold-text";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { WordAudioButton } from "@/components/word-audio-button";
import { boldRuns } from "@/core/grammar-text";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

type Props = PageProps<"/ngu-phap/[bai]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await core.grammarLesson((await params).bai);
  return { title: `${lesson?.title ?? "Bài ngữ pháp"} · Ngữ pháp · Flumii` };
}

export default function GrammarLessonPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </div>
  );
}

async function Lesson({ params }: { params: Props["params"] }) {
  const [{ learner }, { bai }] = await Promise.all([requireLearner(), params]);
  const lesson = await core.grammarLesson(bai);
  if (!lesson) notFound();

  return (
    <>
      <header className="flex flex-col gap-2">
        <Badge variant="secondary" className="self-start">
          <span className="sr-only">Trình độ </span>
          {lesson.level}
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
      </header>

      <section aria-labelledby="giai-thich" className="flex flex-col gap-3">
        <h2 id="giai-thich" className="text-lg font-semibold tracking-tight">
          Giải thích
        </h2>
        {lesson.explanation.split("\n\n").map((paragraph, i) => (
          <p key={i} className="whitespace-pre-line leading-relaxed">
            <BoldText parts={boldRuns(paragraph)} />
          </p>
        ))}
      </section>

      <section aria-labelledby="vi-du" className="flex flex-col gap-3">
        <h2 id="vi-du" className="text-lg font-semibold tracking-tight">
          Câu ví dụ
        </h2>
        <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {lesson.examples.map((example, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-base" lang="en">
                  <BoldText parts={example.parts} />
                </p>
                <p className="text-sm text-muted-foreground">{example.vietnamese}</p>
              </div>
              <WordAudioButton word={example} accent={learner.accent} />
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
