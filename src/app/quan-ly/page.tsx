import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { CreateTopicForm } from "./create-topic-form";
import { LEVEL_SCALE_LABELS } from "./khoa-hoc/labels";
import { OperatorShell } from "./operator-shell";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function OperatorPage() {
  return (
    <OperatorShell>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Khoá học</h1>
          <p className="text-muted-foreground">
            Mỗi khoá học gom các bộ từ cùng mục đích, gắn trình độ theo một thang.
          </p>
        </div>
        <Link href="/quan-ly/khoa-hoc/moi" className={buttonVariants()}>
          <Plus />
          Thêm khoá học
        </Link>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <CourseList />
      </Suspense>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Bài đọc</h2>
        <p className="text-muted-foreground">
          Soạn, duyệt và đăng bài đọc để người học luyện dịch.
        </p>
        <Link
          href="/quan-ly/bai-doc"
          className={buttonVariants({
            variant: "outline",
            className: "mt-2 self-start",
          })}
        >
          Quản lý bài đọc
          <ArrowRight />
        </Link>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Luyện chính tả</h2>
        <p className="text-muted-foreground">
          Quản lý bộ bài nghe và soạn bài chính tả để người học nghe rồi gõ lại.
        </p>
        <Link
          href="/quan-ly/luyen-chinh-ta"
          className={buttonVariants({
            variant: "outline",
            className: "mt-2 self-start",
          })}
        >
          Quản lý luyện chính tả
          <ArrowRight />
        </Link>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Ngữ pháp</h2>
        <p className="text-muted-foreground">
          Soạn và đăng bài ngữ pháp theo lộ trình trình độ A1 đến C1.
        </p>
        <Link
          href="/quan-ly/ngu-phap"
          className={buttonVariants({
            variant: "outline",
            className: "mt-2 self-start",
          })}
        >
          Quản lý ngữ pháp
          <ArrowRight />
        </Link>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Đề viết</h2>
        <p className="text-muted-foreground">
          Soạn và đăng đề để người học luyện viết theo dạng bài, chủ đề và trình độ.
        </p>
        <Link
          href="/quan-ly/de-viet"
          className={buttonVariants({
            variant: "outline",
            className: "mt-2 self-start",
          })}
        >
          Quản lý đề viết
          <ArrowRight />
        </Link>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Chủ đề bài đọc</h2>
        <p className="text-muted-foreground">
          Chủ đề của bài đọc trong Luyện dịch. Bộ từ dùng danh sách chủ đề từ
          vựng cố định riêng.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <TopicList />
      </Suspense>
    </OperatorShell>
  );
}

async function CourseList() {
  const operator = await requireOperator();
  const [courses, decks] = await Promise.all([
    operator.listCourses(),
    operator.listCuratedDecks(),
  ]);

  if (courses.length === 0) {
    return <p className="text-muted-foreground">Chưa có khoá học nào.</p>;
  }

  return (
    <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
      {courses.map((course) => {
        const own = decks.filter((deck) => deck.course.slug === course.slug);
        const published = own.filter((deck) => deck.state === "published").length;
        const drafts = own.filter((deck) => deck.state === "draft").length;
        return (
          <li key={course.slug}>
            <Link
              href={`/quan-ly/khoa-hoc/${course.slug}`}
              className="flex items-center gap-4 rounded-xl px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="font-medium">{course.title}</span>
                <span className="text-sm text-muted-foreground">
                  {LEVEL_SCALE_LABELS[course.levelScale]}
                </span>
              </span>
              <span className="text-right text-sm text-muted-foreground tabular-nums">
                {published} bộ đã đăng
                {drafts > 0 && <>, {drafts} bản nháp</>}
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function TopicList() {
  const operator = await requireOperator();
  const topics = await operator.listTopics();

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-2">
        {topics.map((topic) => (
          <li
            key={topic.id}
            className="rounded-md bg-muted px-2.5 py-1 text-sm"
          >
            {topic.name}
          </li>
        ))}
      </ul>
      <CreateTopicForm />
    </div>
  );
}
