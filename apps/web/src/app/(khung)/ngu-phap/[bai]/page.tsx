import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Pencil } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import type { GrammarLessonInPath } from "@flumii/core";
import { GRAMMAR_PASS_PERCENT } from "@flumii/core/grammar-pass";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { ExerciseCard } from "./exercise-card";
import { LessonArticle } from "./lesson-article";

type Props = PageProps<"/ngu-phap/[bai]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await core.grammarLesson((await params).bai);
  return { title: `${lesson?.title ?? "Bài ngữ pháp"} · Ngữ pháp · Flumii` };
}

export default function GrammarLessonPage({ params }: Props) {
  return (
    <div className="w-full max-w-7xl">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </div>
  );
}

async function Lesson({ params }: { params: Props["params"] }) {
  const [{ learner }, { bai }] = await Promise.all([requireLearner(), params]);
  const [lesson, path] = await Promise.all([core.grammarLesson(bai), core.grammarPath(learner.id)]);
  if (!lesson) notFound();
  const standing = path.flatMap(({ lessons }) => lessons).find(({ slug }) => slug === bai) ?? null;
  return (
    <LessonArticle
      lesson={lesson}
      path={path}
      accent={learner.accent}
      exercises={<Exercises slug={lesson.slug} standing={standing} />}
    />
  );
}

/**
 * The way into the lesson's exercises, the whole card a link: to begin
 * them, pick them up where they were left, or do them again, with the best
 * score so far and whether it completed the lesson, or that the Learner knows it.
 */
function Exercises({
  slug,
  standing,
}: {
  slug: string;
  standing: Pick<GrammarLessonInPath, "status" | "completed" | "known" | "best"> | null;
}) {
  const status = standing?.status ?? "not-started";
  const best = standing?.best ?? null;
  const toComplete = standing?.known
    ? `Bạn đã biết bài này. Đạt từ ${GRAMMAR_PASS_PERCENT}% để chuyển thành hoàn thành.`
    : `Đạt từ ${GRAMMAR_PASS_PERCENT}% để hoàn thành bài.`;
  const action = { "not-started": "Luyện tập", "in-progress": "Làm tiếp", practiced: "Làm lại", completed: "Làm lại" }[status];
  return (
    <ExerciseCard href={`/ngu-phap/${slug}/lam-bai`} icon={Pencil} title={action}>
      {best
        ? `Điểm cao nhất của bạn: đúng ${best.right}/${best.total} câu. ${
            standing?.completed ? "Bạn đã hoàn thành bài này." : toComplete
          }`
        : status === "in-progress"
          ? "Bạn đang làm dở, làm tiếp từ câu đang dừng."
          : standing?.known
            ? toComplete
            : "Mỗi câu trả lời một lần, có đáp án và giải thích ngay."}
    </ExerciseCard>
  );
}
