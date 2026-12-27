import type { Metadata } from "next";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { PageHeading, Panel } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { COURSES, here } from "../../trail";
import { CreateCourseForm } from "./create-course-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Thêm khoá học · Flumii",
  robots: { index: false },
};

export default function NewCoursePage() {
  return (
    <OperatorShell trail={[COURSES, here("Thêm khoá học")]}>
      <PageHeading
        title="Thêm khoá học"
        note="Bộ từ trong khoá học được gắn trình độ theo thang bạn chọn. Đường dẫn của khoá học lấy từ tên và giữ nguyên khi đổi tên sau này."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewCourseForm />
      </Suspense>
    </OperatorShell>
  );
}

async function NewCourseForm() {
  await requireOperator();
  return <Panel>
        <CreateCourseForm />
      </Panel>;
}
