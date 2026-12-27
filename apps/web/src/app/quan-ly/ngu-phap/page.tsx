import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/loading";
import { GRAMMAR_LEVELS } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { EmptyList, Facts, PageHeading, ROW_LINK, RowList, StateBadge } from "../content-parts";
import { OperatorShell } from "../operator-shell";
import { GRAMMAR } from "../trail";
import { CreateGrammarLessonForm } from "./create-lesson-form";
import { LessonOrderControls } from "./lesson-order-controls";

export const metadata: Metadata = {
  title: "Ngữ pháp · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function GrammarLessonsPage() {
  return (
    <OperatorShell trail={[GRAMMAR]}>
      <PageHeading
        title="Ngữ pháp"
        note="Người học thấy các bài đã đăng theo thứ tự dưới đây. Dùng mũi tên để đổi thứ tự trong một trình độ; bài mới đứng cuối trình độ của nó."
        actions={<CreateGrammarLessonForm />}
      />
      <Suspense fallback={<ListSkeleton />}>
        <LessonList />
      </Suspense>
    </OperatorShell>
  );
}

async function LessonList() {
  const operator = await requireOperator();
  const lessons = await operator.listGrammarLessons();

  if (lessons.length === 0) {
    return (
      <EmptyList
        title="Chưa có bài ngữ pháp nào"
        description="Mỗi bài dạy một hoặc vài điểm ngữ pháp gần nhau ở một trình độ."
      />
    );
  }

  return GRAMMAR_LEVELS.map((level) => {
    const ofLevel = lessons.filter((lesson) => lesson.level === level);
    if (ofLevel.length === 0) return null;
    const drafts = ofLevel.filter((lesson) => lesson.state === "draft").length;
    return (
      <section key={level} aria-labelledby={`trinh-do-${level}`} className="flex flex-col gap-3 not-first:mt-2">
        <div className="flex items-baseline gap-3">
          <h2 id={`trinh-do-${level}`} className="text-lg font-semibold tracking-tight">
            {level}
          </h2>
          <Facts items={[`${ofLevel.length} bài`, drafts > 0 && `${drafts} bản nháp`]} />
        </div>
        <RowList>
          {ofLevel.map((lesson, i) => (
            <li key={lesson.id} className="flex items-center">
              <Link href={`/quan-ly/ngu-phap/${lesson.id}`} className={ROW_LINK}>
                <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
                  <span className="flex-1 font-medium">{lesson.title}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">{lesson.exampleCount} câu ví dụ</span>
                </span>
                <span className="shrink-0 sm:w-24">
                  <StateBadge state={lesson.state} />
                </span>
              </Link>
              <LessonOrderControls lesson={lesson} first={i === 0} last={i === ofLevel.length - 1} />
            </li>
          ))}
        </RowList>
      </section>
    );
  });
}
