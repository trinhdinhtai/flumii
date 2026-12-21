import type { Metadata } from "next";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { CreateCourseForm } from "./create-course-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Thêm khoá học · Flumii",
  robots: { index: false },
};

export default function NewCoursePage() {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Thêm khoá học</h1>
        <p className="text-muted-foreground">
          Bộ từ trong khoá học được gắn trình độ theo thang bạn chọn. Đường dẫn
          của khoá học lấy từ tên và giữ nguyên khi đổi tên sau này.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <NewCourseForm />
      </Suspense>
    </OperatorShell>
  );
}

async function NewCourseForm() {
  await requireOperator();
  return <CreateCourseForm />;
}
