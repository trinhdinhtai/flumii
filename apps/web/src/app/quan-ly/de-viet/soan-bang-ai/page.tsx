import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import { MAX_WRITING_PROMPTS_PER_RUN } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { PageHeading } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { WRITING, here } from "../../trail";
import { GenerateWritingPromptsForm } from "./generate-writing-prompts-form";

// A run may ask AI twice, each call up to 60s.
export const maxDuration = 150;

export const metadata: Metadata = {
  title: "Soạn đề viết bằng AI · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function GenerateWritingPromptsPage() {
  return (
    <OperatorShell trail={[WRITING, here("Soạn bằng AI")]}>
      <PageHeading
        title="Soạn đề viết bằng AI"
        note={`AI soạn tối đa ${MAX_WRITING_PROMPTS_PER_RUN} đề mỗi lần, kèm bản dịch và số từ gợi ý theo trình độ; đề A1–B1 có thêm ý gợi ý và từ nên dùng. Bạn xem ước tính chi phí trước khi chạy, và mọi đề soạn ra đều là bản nháp chờ duyệt.`}
      />
      <Suspense fallback={<PageSkeleton />}>
        <Generator />
      </Suspense>
    </OperatorShell>
  );
}

async function Generator() {
  const operator = await requireOperator();
  if (!operator.canGenerateWritingPrompts) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">
          Chưa cấu hình AI nên chưa soạn đề được. Bạn vẫn có thể tự viết đề.
        </p>
        <Link href="/quan-ly/de-viet/moi" className={buttonVariants({ variant: "outline" })}>
          Tự viết đề
        </Link>
      </div>
    );
  }
  return <GenerateWritingPromptsForm />;
}
