import type { Metadata } from "next";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { PageHeading, Panel } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { PASSAGES, here } from "../../trail";
import { CreatePassageForm } from "./create-passage-form";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Thêm bài đọc · Flumii",
  robots: { index: false },
};

export default function NewPassagePage() {
  return (
    <OperatorShell trail={[PASSAGES, here("Thêm bài đọc")]}>
      <PageHeading
        title="Thêm bài đọc"
        note="Bài đọc mới là bản nháp: người học chưa thấy cho đến khi bạn đăng."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewPassageForm />
      </Suspense>
    </OperatorShell>
  );
}

async function NewPassageForm() {
  const operator = await requireOperator();
  return <Panel>
        <CreatePassageForm topics={await operator.listTopics()} />
      </Panel>;
}
