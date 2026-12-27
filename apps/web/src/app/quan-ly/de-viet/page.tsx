import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Sparkles } from "lucide-react";
import { ListSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import type { WritingPromptFilter } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import {
  isWritingLevel,
  isWritingPromptState,
  isWritingTopic,
  isWritingType,
  WRITING_LEVEL_ITEMS,
  WRITING_STATE_ITEMS,
  WRITING_TOPIC_ITEMS,
  WRITING_TOPIC_NAMES,
  WRITING_TYPE_ITEMS,
  WRITING_TYPE_NAMES,
} from "./labels";
import {
  Cell,
  ContentTable,
  EmptyList,
  Facts,
  HeadCell,
  PageHeading,
  ROW_TITLE,
  StateBadge,
  TableHead,
  TableRow,
} from "../content-parts";
import { WRITING } from "../trail";
import { UrlFilters } from "../url-filters";

export const metadata: Metadata = {
  title: "Đề viết · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type SearchParams = PageProps<"/quan-ly/de-viet">["searchParams"];

export default function WritingPromptsPage({ searchParams }: PageProps<"/quan-ly/de-viet">) {
  return (
    <OperatorShell trail={[WRITING]}>
      <PageHeading
        title="Đề viết"
        note="Đề để người học luyện viết. Đề mới bắt đầu là bản nháp; người học chỉ thấy đề đã đăng."
        actions={
          <>
            <Link href="/quan-ly/de-viet/soan-bang-ai" className={buttonVariants({ variant: "outline" })}>
              <Sparkles />
              Soạn bằng AI
            </Link>
            <Link href="/quan-ly/de-viet/moi" className={buttonVariants()}>
              <Plus />
              Thêm đề viết
            </Link>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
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

  const filtered = Object.values(filter).some(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <UrlFilters
        filters={[
          { name: "trang-thai", label: "Trạng thái", items: WRITING_STATE_ITEMS },
          { name: "trinh-do", label: "Trình độ", items: WRITING_LEVEL_ITEMS },
          { name: "dang-bai", label: "Dạng bài", items: WRITING_TYPE_ITEMS },
          { name: "chu-de", label: "Chủ đề", items: WRITING_TOPIC_ITEMS },
        ]}
        count={`${prompts.length} đề viết`}
      />
      {prompts.length === 0 ? (
        filtered ? (
          <EmptyList title="Không có đề viết nào khớp" description="Đổi hoặc bỏ bớt bộ lọc để xem các đề khác." />
        ) : (
          <EmptyList title="Chưa có đề viết nào" description="Tự viết đề đầu tiên hoặc để AI soạn bản nháp." />
        )
      ) : (
        <ContentTable>
          <TableHead>
            <HeadCell>Đề</HeadCell>
            <HeadCell>Dạng bài</HeadCell>
            <HeadCell>Chủ đề</HeadCell>
            <HeadCell>Trình độ</HeadCell>
            <HeadCell className="text-right">Số từ gợi ý</HeadCell>
            <HeadCell>Trạng thái</HeadCell>
          </TableHead>
          <tbody>
            {prompts.map((prompt) => (
              <TableRow key={prompt.id}>
                <Cell className="md:w-1/2">
                  <Link href={`/quan-ly/de-viet/${prompt.id}`} lang="en" className={ROW_TITLE}>
                    {prompt.english}
                  </Link>
                  <Facts
                    className="mt-1.5 md:hidden"
                    items={[prompt.level, WRITING_TYPE_NAMES[prompt.type], WRITING_TOPIC_NAMES[prompt.topic]]}
                  />
                </Cell>
                <Cell wide>{WRITING_TYPE_NAMES[prompt.type]}</Cell>
                <Cell wide>{WRITING_TOPIC_NAMES[prompt.topic]}</Cell>
                <Cell wide>{prompt.level}</Cell>
                <Cell wide className="text-right tabular-nums">
                  {prompt.minWords}–{prompt.maxWords}
                </Cell>
                <Cell className="max-md:text-right max-md:align-top">
                  <StateBadge state={prompt.state} />
                </Cell>
              </TableRow>
            ))}
          </tbody>
        </ContentTable>
      )}
    </div>
  );
}
