import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { EmptyList, Facts, PageHeading, ROW_LINK, RowList } from "./content-parts";
import { LEVEL_SCALE_LABELS } from "./khoa-hoc/labels";
import { OperatorShell } from "./operator-shell";
import { COURSES } from "./trail";
import { ListSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function OperatorPage() {
  return (
    <OperatorShell trail={[COURSES]}>
      <PageHeading
        title="Khoá học"
        note="Mỗi khoá học gom các bộ từ cùng mục đích, gắn trình độ theo một thang."
        actions={
          <Link href="/quan-ly/khoa-hoc/moi" className={buttonVariants()}>
            <Plus />
            Thêm khoá học
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <CourseList />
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
    return <EmptyList title="Chưa có khoá học nào" description="Thêm khoá học đầu tiên, rồi soạn các bộ từ trong đó." />;
  }

  return (
    <RowList>
      {courses.map((course) => {
        const own = decks.filter((deck) => deck.course.slug === course.slug);
        const published = own.filter((deck) => deck.state === "published").length;
        const drafts = own.filter((deck) => deck.state === "draft").length;
        return (
          <li key={course.slug} className="flex">
            <Link href={`/quan-ly/khoa-hoc/${course.slug}`} className={ROW_LINK}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-medium">{course.title}</span>
                <Facts
                  items={[
                    LEVEL_SCALE_LABELS[course.levelScale],
                    `${published} bộ đã đăng`,
                    drafts > 0 && `${drafts} bản nháp`,
                  ]}
                />
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </RowList>
  );
}
