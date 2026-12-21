import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Course, CuratedDeckSummary } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { levelLabel } from "@/app/tu-vung-labels";
import { OperatorShell } from "../../operator-shell";
import { DECK_STATE_LABELS, LEVEL_SCALE_LABELS } from "../labels";
import { EditCourseForm } from "./edit-course-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Khoá học · Flumii",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/khoa-hoc/[khoa-hoc]">;

export default function OperatorCoursePage({ params }: Props) {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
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
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span>{LEVEL_SCALE_LABELS[course.levelScale]}</span>
          <Link
            href={`/tu-vung/${course.slug}`}
            className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline"
          >
            /tu-vung/{course.slug}
            <ExternalLink aria-hidden className="size-3.5" />
          </Link>
        </p>
      </section>
      <EditCourseForm
        slug={course.slug}
        title={course.title}
        levelScale={course.levelScale}
        scaleLocked={decks.length > 0}
      />
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight">Bộ từ</h2>
          <Link
            href={`/quan-ly/khoa-hoc/${course.slug}/moi`}
            className={buttonVariants()}
          >
            <Plus />
            Thêm bộ từ
          </Link>
        </div>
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
    return <p className="text-muted-foreground">Khoá học này chưa có bộ từ nào.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left whitespace-nowrap text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Chủ đề
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Trình độ
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Số từ
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Trạng thái
            </th>
          </tr>
        </thead>
        <tbody>
          {/* By Topic, then easiest level first. */}
          {decks.map((deck) => (
            <tr key={deck.slug} className="border-t border-foreground/10">
              <td className="min-w-48 px-4 py-3">
                <Link
                  href={`/quan-ly/khoa-hoc/${course.slug}/${deck.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {deck.topic.name}
                </Link>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {levelLabel(course.levelScale, deck.level)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {deck.wordCount}
              </td>
              <td className="px-4 py-3">
                <Badge variant={deck.state === "published" ? "secondary" : "outline"}>
                  {DECK_STATE_LABELS[deck.state]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
