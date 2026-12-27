import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { levelLabel } from "@/app/tu-vung-labels";
import { PageHeading, Panel } from "../../../content-parts";
import { OperatorShell } from "../../../operator-shell";
import { COURSES, here } from "../../../trail";
import { CreateDeckForm } from "./create-deck-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Thêm bộ từ · Flumii",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/khoa-hoc/[khoa-hoc]/moi">;

export default function NewDeckPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <OperatorShell trail={[COURSES]}>
          <PageSkeleton />
        </OperatorShell>
      }
    >
      <NewDeck params={params} />
    </Suspense>
  );
}

async function NewDeck({ params }: { params: Props["params"] }) {
  const operator = await requireOperator();
  const { "khoa-hoc": courseSlug } = await params;
  const course = await operator.getCourse(courseSlug);
  if (!course) notFound();

  return (
    <OperatorShell
      trail={[
        COURSES,
        { label: course.title, href: `/quan-ly/khoa-hoc/${course.slug}` },
        here("Thêm bộ từ"),
      ]}
    >
      <PageHeading
        title={`Thêm bộ từ vào ${course.title}`}
        note="Bộ từ mới là bản nháp: người học chưa thấy cho đến khi bạn đăng."
      />
      <Panel>
        <CreateDeckForm
          courseSlug={course.slug}
          levels={course.levels.map((level) => ({
            value: level,
            label: levelLabel(course.levelScale, level),
          }))}
        />
      </Panel>
    </OperatorShell>
  );
}
