import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../bai-doc/labels";
import { OperatorShell } from "../../operator-shell";
import { WRITING_STATE_LABELS, WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "../labels";
import { WritingPromptForm } from "../writing-prompt-form";
import { DeletePromptButton, PromptStateButton } from "./prompt-state-actions";

export const metadata: Metadata = {
  title: "Sửa đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/de-viet/[id]">["params"];

export default function WritingPromptPage({ params }: PageProps<"/quan-ly/de-viet/[id]">) {
  return (
    <OperatorShell back={{ href: "/quan-ly/de-viet", label: "Đề viết" }}>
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
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Đề viết</h1>
            <Badge variant={prompt.state === "draft" ? "outline" : "secondary"}>
              {WRITING_STATE_LABELS[prompt.state]}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {prompt.level} · {WRITING_TYPE_NAMES[prompt.type]} · {WRITING_TOPIC_NAMES[prompt.topic]} · {prompt.minWords}–{prompt.maxWords} từ
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <PromptStateButton promptId={prompt.id} state={prompt.state} />
          <DeletePromptButton promptId={prompt.id} />
        </div>
      </section>
      {/* Keyed so a saved change shows as the form's new starting point. */}
      <WritingPromptForm key={JSON.stringify(prompt)} prompt={prompt} />
    </>
  );
}
