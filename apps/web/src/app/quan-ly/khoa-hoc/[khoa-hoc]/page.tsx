import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Course, CuratedDeckSummary } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { levelLabel } from "@/app/tu-vung-labels";
import { Cell, ContentTable, EmptyList, Facts, HeadCell, PageHeading, Panel, ROW_TITLE, StateBadge, TableHead, TableRow } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { courseTrail } from "../../trail";
import { LEVEL_SCALE_LABELS } from "../labels";
import { EditCourseForm } from "./edit-course-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Khoá học · Flumii",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/khoa-hoc/[khoa-hoc]">;

export default function OperatorCoursePage({ params }: Props) {
  return (
    <OperatorShell trail={courseTrail(params)}>
      <Suspense fallback={<PageSkeleton />}>
        <CourseEditor params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function CourseEditor({ params }: { params: Props["params"] }) {
  const operator = await requireOperator();
  const { "khoa-hoc": slug } = await params;
  const [course, decks] = await Promise.all([
    operator.getCourse(slug),
    operator.listCuratedDecks({ course: slug }),
  ]);
  if (!course) notFound();

  return (
    <>
      <PageHeading
        title={course.title}
        facts={[LEVEL_SCALE_LABELS[course.levelScale], `${decks.length} bộ từ`]}
        actions={
          <>
            <Link href={`/tu-vung/${course.slug}`} className={buttonVariants({ variant: "outline" })}>
              <ExternalLink />
              Xem như người học
            </Link>
            <Link href={`/quan-ly/khoa-hoc/${course.slug}/moi`} className={buttonVariants()}>
              <Plus />
              Thêm bộ từ
            </Link>
          </>
        }
      />
      <Panel>
        <EditCourseForm
          slug={course.slug}
          title={course.title}
          levelScale={course.levelScale}
          scaleLocked={decks.length > 0}
        />
      </Panel>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Bộ từ</h2>
        <DeckTable course={course} decks={decks} />
      </section>
    </>
  );
}

function DeckTable({
  course,
  decks,
}: {
  course: Course;
  decks: CuratedDeckSummary[];
}) {
  if (decks.length === 0) {
    return <EmptyList title="Khoá học này chưa có bộ từ nào" description="Thêm bộ từ đầu tiên theo một chủ đề và trình độ." />;
  }

  return (
    <ContentTable>
      <TableHead>
        <HeadCell>Chủ đề</HeadCell>
        <HeadCell>Trình độ</HeadCell>
        <HeadCell className="text-right">Số từ</HeadCell>
        <HeadCell>Trạng thái</HeadCell>
      </TableHead>
      <tbody>
        {/* By Topic, then easiest level first. */}
        {decks.map((deck) => (
          <TableRow key={deck.slug}>
            <Cell className="md:w-1/2">
              <Link href={`/quan-ly/khoa-hoc/${course.slug}/${deck.slug}`} className={ROW_TITLE}>
                {deck.topic.name}
              </Link>
              <Facts
                className="mt-1 md:hidden"
                items={[levelLabel(course.levelScale, deck.level), `${deck.wordCount} từ`]}
              />
            </Cell>
            <Cell wide>{levelLabel(course.levelScale, deck.level)}</Cell>
            <Cell wide className="text-right tabular-nums">
              {deck.wordCount}
            </Cell>
            <Cell className="max-md:text-right max-md:align-top">
              <StateBadge state={deck.state} />
            </Cell>
          </TableRow>
        ))}
      </tbody>
    </ContentTable>
  );
}
