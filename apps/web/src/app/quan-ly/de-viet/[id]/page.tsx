import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../bai-doc/labels";
import { PageHeading, Panel } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { WRITING, here } from "../../trail";
import { WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "../labels";
import { WritingPromptForm } from "../writing-prompt-form";
import { DeletePromptButton, PromptStateButton } from "./prompt-state-actions";

export const metadata: Metadata = {
  title: "Sửa đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/de-viet/[id]">["params"];

export default function WritingPromptPage({ params }: PageProps<"/quan-ly/de-viet/[id]">) {
  return (
    <OperatorShell trail={[WRITING, here("Sửa đề viết")]}>
      <Suspense fallback={<PageSkeleton />}>
        <Prompt params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function Prompt({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const prompt = await operator.getWritingPrompt(id);
  if (!prompt) notFound();

  return (
    <>
      <PageHeading
        title="Sửa đề viết"
        state={prompt.state}
        facts={[
          prompt.level,
          WRITING_TYPE_NAMES[prompt.type],
          WRITING_TOPIC_NAMES[prompt.topic],
          `${prompt.minWords}–${prompt.maxWords} từ`,
        ]}
        actions={
          <>
            <DeletePromptButton promptId={prompt.id} />
            <PromptStateButton promptId={prompt.id} state={prompt.state} />
          </>
        }
      />
      {/* Keyed so a saved change shows as the form's new starting point. */}
      <Panel>
        <WritingPromptForm key={JSON.stringify(prompt)} prompt={prompt} />
      </Panel>
    </>
  );
}
