import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { GRAMMAR_LEVELS } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import { CreateGrammarLessonForm } from "./create-lesson-form";
import { GRAMMAR_STATE_LABELS } from "./labels";
import { LessonOrderControls } from "./lesson-order-controls";

export const metadata: Metadata = {
  title: "Ngữ pháp · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function GrammarLessonsPage() {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Ngữ pháp</h1>
        <p className="text-muted-foreground">
          Mỗi bài dạy một hoặc vài điểm ngữ pháp gần nhau ở một trình độ. Người học thấy các bài đã đăng theo thứ tự dưới đây;
          bài mới đứng cuối trình độ của nó và bắt đầu là bản nháp. Dùng mũi tên để đổi thứ tự trong một trình độ.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <LessonList />
      </Suspense>
      <CreateGrammarLessonForm />
    </OperatorShell>
  );
}

async function LessonList() {
  const operator = await requireOperator();
  const lessons = await operator.listGrammarLessons();

  if (lessons.length === 0) {
    return <p className="text-muted-foreground">Chưa có bài ngữ pháp nào.</p>;
  }

  return GRAMMAR_LEVELS.map((level) => {
    const ofLevel = lessons.filter((lesson) => lesson.level === level);
    if (ofLevel.length === 0) return null;
    return (
      <section key={level} aria-labelledby={`trinh-do-${level}`} className="flex flex-col gap-3">
        <h2 id={`trinh-do-${level}`} className="text-lg font-semibold tracking-tight">
          {level}
        </h2>
        <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
          {ofLevel.map((lesson, i) => (
            <li key={lesson.id} className="flex items-center">
              <Link
                href={`/quan-ly/ngu-phap/${lesson.id}`}
                className="flex flex-1 items-center gap-4 rounded-xl px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex-1 font-medium">{lesson.title}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{lesson.exampleCount} câu ví dụ</span>
                <Badge variant={lesson.state === "draft" ? "outline" : "secondary"}>
                  {GRAMMAR_STATE_LABELS[lesson.state]}
                </Badge>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
              <LessonOrderControls lesson={lesson} first={i === 0} last={i === ofLevel.length - 1} />
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
