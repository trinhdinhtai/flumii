import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { MAX_PASSAGES_PER_RUN } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { GeneratePassagesForm } from "./generate-passages-form";
import { PageSkeleton } from "@/components/loading";

// A run may plan twice and write a Passage twice, each call up to 60s.
export const maxDuration = 300;

export const metadata: Metadata = {
  title: "Sinh bài đọc bằng AI · Flumii",
  robots: { index: false },
};

export default function GeneratePassagesPage() {
  return (
    <OperatorShell back={{ href: "/quan-ly/bai-doc", label: "Bài đọc" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Sinh bài đọc bằng AI
        </h1>
        <p className="text-muted-foreground">
          AI viết tối đa {MAX_PASSAGES_PER_RUN} bài mỗi lần, mỗi bài đã chia
          sẵn thành từng cặp câu Anh – Việt. Bạn xem ước tính chi phí trước khi
          chạy, và mọi bài sinh ra đều là bản nháp chờ duyệt.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <Generator />
      </Suspense>
    </OperatorShell>
  );
}

async function Generator() {
  const operator = await requireOperator();
  if (!operator.canGeneratePassages) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">
          Chưa cấu hình AI nên chưa sinh bài được. Bạn vẫn có thể thêm bài đọc
          bằng tay.
        </p>
        <Link
          href="/quan-ly/bai-doc/moi"
          className={buttonVariants({ variant: "outline" })}
        >
          Thêm bài đọc bằng tay
        </Link>
      </div>
    );
  }
  return <GeneratePassagesForm topics={await operator.listTopics()} />;
}
