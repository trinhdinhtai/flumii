import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Sparkles } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { WritingPromptFilter } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import {
  isWritingLevel,
  isWritingPromptState,
  isWritingTopic,
  isWritingType,
  WRITING_STATE_LABELS,
  WRITING_TOPIC_NAMES,
  WRITING_TYPE_NAMES,
} from "./labels";
import { WritingPromptFilters } from "./writing-prompt-filters";

export const metadata: Metadata = {
  title: "Đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type SearchParams = PageProps<"/quan-ly/de-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/quan-ly/de-viet">) {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Đề viết</h1>
          <p className="text-muted-foreground">
            Đề để người học luyện viết. Đề mới bắt đầu là bản nháp; người học chỉ thấy đề đã đăng.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/quan-ly/de-viet/soan-bang-ai" className={buttonVariants({ variant: "outline" })}>
            <Sparkles />
            Soạn bằng AI
          </Link>
          <Link href="/quan-ly/de-viet/moi" className={buttonVariants()}>
            <Plus />
            Thêm đề viết
          </Link>
        </div>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <PromptList searchParams={searchParams} />
      </Suspense>
    </OperatorShell>
  );
}

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function PromptList({ searchParams }: { searchParams: SearchParams }) {
  const operator = await requireOperator();
  const query = await searchParams;
  const level = one(query["trinh-do"]);
  const type = one(query["dang-bai"]);
  const topic = one(query["chu-de"]);
  const state = one(query["trang-thai"]);
  // Filters the URL gets wrong are dropped rather than failing the page.
  const filter: WritingPromptFilter = {
    level: isWritingLevel(level) ? level : undefined,
    type: isWritingType(type) ? type : undefined,
    topic: isWritingTopic(topic) ? topic : undefined,
    state: isWritingPromptState(state) ? state : undefined,
  };
  const prompts = await operator.listWritingPrompts(filter);

  return (
    <div className="flex flex-col gap-4">
      <WritingPromptFilters />
      {prompts.length === 0 ? (
        <p className="text-muted-foreground">Không có đề viết nào.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Đề
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Dạng bài
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Chủ đề
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Trình độ
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Số từ gợi ý
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Trạng thái
                </th>
              </tr>
            </thead>
            <tbody>
              {prompts.map((prompt) => (
                <tr key={prompt.id} className="border-t border-foreground/10">
                  <td className="max-w-md px-4 py-3">
                    <Link
                      href={`/quan-ly/de-viet/${prompt.id}`}
                      lang="en"
                      className="line-clamp-2 font-medium underline-offset-4 hover:underline"
                    >
                      {prompt.english}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{WRITING_TYPE_NAMES[prompt.type]}</td>
                  <td className="px-4 py-3">{WRITING_TOPIC_NAMES[prompt.topic]}</td>
                  <td className="px-4 py-3">{prompt.level}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {prompt.minWords}–{prompt.maxWords}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={prompt.state === "draft" ? "outline" : "secondary"}>
                      {WRITING_STATE_LABELS[prompt.state]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
