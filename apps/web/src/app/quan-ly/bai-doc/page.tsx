import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Sparkles, Tags } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PassageFilter } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import {
  isLevel,
  isPassageState,
  isUuid,
  LENGTH_LABELS,
  LEVEL_ITEMS,
  STATE_LABELS,
} from "./labels";
import { TopicsDialog } from "./topics-dialog";
import {
  AiBadge,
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
import { PASSAGES } from "../trail";
import { UrlFilters } from "../url-filters";
import { ListSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Bài đọc · Flumii",
  robots: { index: false },
};

type SearchParams = PageProps<"/quan-ly/bai-doc">["searchParams"];

export default function PassagesPage({ searchParams }: PageProps<"/quan-ly/bai-doc">) {
  return (
    <OperatorShell trail={[PASSAGES]}>
      <PageHeading
        title="Bài đọc"
        note="Bài đọc để người học luyện dịch từng câu, Anh → Việt và Việt → Anh."
        actions={
          <>
            <Suspense
              fallback={
                <Button variant="outline" disabled>
                  <Tags />
                  Chủ đề
                </Button>
              }
            >
              <Topics />
            </Suspense>
            <Suspense
              fallback={
                <Button variant="outline" disabled>
                  <Sparkles />
                  Sinh bằng AI
                </Button>
              }
            >
              <GenerateLink />
            </Suspense>
            <Link href="/quan-ly/bai-doc/moi" className={buttonVariants()}>
              <Plus />
              Thêm bài đọc
            </Link>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <PassageList searchParams={searchParams} />
      </Suspense>
    </OperatorShell>
  );
}

/** The Topics of Passages, looked after in a dialog. */
async function Topics() {
  const operator = await requireOperator();
  return <TopicsDialog topics={await operator.listTopics()} />;
}

/** The way to AI generation, or a note that AI is not set up. */
async function GenerateLink() {
  const operator = await requireOperator();
  if (!operator.canGeneratePassages) {
    return (
      <Button variant="outline" disabled>
        <Sparkles />
        Sinh bằng AI (chưa cấu hình AI)
      </Button>
    );
  }
  return (
    <Link
      href="/quan-ly/bai-doc/sinh-bang-ai"
      className={buttonVariants({ variant: "outline" })}
    >
      <Sparkles />
      Sinh bằng AI
    </Link>
  );
}

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function PassageList({ searchParams }: { searchParams: SearchParams }) {
  const operator = await requireOperator();
  const query = await searchParams;
  const state = one(query["trang-thai"]);
  const level = one(query["cap-do"]);
  const topicId = one(query["chu-de"]);
  // Filters the URL gets wrong are dropped rather than failing the page.
  const filter: PassageFilter = {
    state: isPassageState(state) ? state : undefined,
    level: isLevel(level) ? level : undefined,
    topicId: topicId && isUuid(topicId) ? topicId : undefined,
  };
  const [topics, passages] = await Promise.all([
    operator.listTopics(),
    operator.listPassages(filter),
  ]);

  const filtered = Boolean(filter.state || filter.level || filter.topicId);

  return (
    <div className="flex flex-col gap-4">
      <UrlFilters
        filters={[
          {
            name: "trang-thai",
            label: "Trạng thái",
            items: Object.entries(STATE_LABELS).map(([value, label]) => ({ value, label })),
          },
          { name: "cap-do", label: "Trình độ", items: LEVEL_ITEMS },
          {
            name: "chu-de",
            label: "Chủ đề",
            items: topics.map((topic) => ({ value: topic.id, label: topic.name })),
          },
        ]}
        count={`${passages.length} bài đọc`}
      />
      {passages.length === 0 ? (
        filtered ? (
          <EmptyList title="Không có bài đọc nào khớp" description="Đổi hoặc bỏ bớt bộ lọc để xem các bài khác." />
        ) : (
          <EmptyList title="Chưa có bài đọc nào" description="Thêm bài đọc đầu tiên, soạn từng cặp câu rồi đăng." />
        )
      ) : (
        <ContentTable>
          <TableHead>
            <HeadCell>Câu đầu</HeadCell>
            <HeadCell>Chủ đề</HeadCell>
            <HeadCell>Trình độ</HeadCell>
            <HeadCell>Độ dài</HeadCell>
            <HeadCell className="text-right">Số câu</HeadCell>
            <HeadCell>Trạng thái</HeadCell>
          </TableHead>
          <tbody>
            {passages.map((passage) => (
              <TableRow key={passage.id}>
                <Cell className="md:w-1/2">
                  <Link href={`/quan-ly/bai-doc/${passage.id}`} className={ROW_TITLE}>
                    {passage.firstSentence || "(Chưa có câu nào)"}
                  </Link>
                  <Facts
                    className="mt-1.5 md:hidden"
                    items={[passage.level, passage.topic.name, `${passage.sentenceCount} câu`]}
                  />
                </Cell>
                <Cell wide>{passage.topic.name}</Cell>
                <Cell wide>{passage.level}</Cell>
                <Cell wide>{LENGTH_LABELS[passage.length]}</Cell>
                <Cell wide className="text-right tabular-nums">
                  {passage.sentenceCount}
                </Cell>
                <Cell className="max-md:align-top">
                  <div className="flex items-center gap-1 max-md:flex-col max-md:items-end">
                    <StateBadge state={passage.state} />
                    {passage.source === "ai" && <AiBadge />}
                  </div>
                </Cell>
              </TableRow>
            ))}
          </tbody>
        </ContentTable>
      )}
    </div>
  );
}
