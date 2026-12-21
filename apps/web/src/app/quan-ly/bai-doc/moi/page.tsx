import type { Metadata } from "next";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { CreatePassageForm } from "./create-passage-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Thêm bài đọc · Flumii",
  robots: { index: false },
};

export default function NewPassagePage() {
  return (
    <OperatorShell back={{ href: "/quan-ly/bai-doc", label: "Bài đọc" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Thêm bài đọc</h1>
        <p className="text-muted-foreground">
          Bài đọc mới là bản nháp: người học chưa thấy cho đến khi bạn đăng.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <NewPassageForm />
      </Suspense>
    </OperatorShell>
  );
}

async function NewPassageForm() {
  const operator = await requireOperator();
  return <CreatePassageForm topics={await operator.listTopics()} />;
}
