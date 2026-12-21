import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PassageFilter } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import {
  isLevel,
  isPassageState,
  isUuid,
  LENGTH_LABELS,
  STATE_LABELS,
} from "./labels";
import { PassageFilters } from "./passage-filters";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Bài đọc · Flumii",
  robots: { index: false },
};

type SearchParams = PageProps<"/quan-ly/bai-doc">["searchParams"];

export default function PassagesPage({
  searchParams,
}: PageProps<"/quan-ly/bai-doc">) {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Bài đọc</h1>
          <p className="text-muted-foreground">
            Bài đọc để người học luyện dịch từng câu, Anh → Việt và Việt → Anh.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
        </div>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <PassageList searchParams={searchParams} />
      </Suspense>
    </OperatorShell>
  );
}

/** The way to AI generation, or a note that AI is not set up. */
async function GenerateLink() {
  const operator = await requireOperator();
  if (!operator.canGeneratePassages) {
    return (
      <Button variant="outline" disabled title="Chưa cấu hình AI">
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

  return (
    <div className="flex flex-col gap-4">
      <PassageFilters topics={topics} />
      {passages.length === 0 ? (
        <p className="text-muted-foreground">Không có bài đọc nào.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Câu đầu
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Chủ đề
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Cấp độ
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Độ dài
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Số câu
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Trạng thái
                </th>
              </tr>
            </thead>
            <tbody>
              {passages.map((passage) => (
                <tr key={passage.id} className="border-t border-foreground/10">
                  <td className="max-w-md px-4 py-3">
                    <Link
                      href={`/quan-ly/bai-doc/${passage.id}`}
                      className="line-clamp-2 font-medium underline-offset-4 hover:underline"
                    >
                      {passage.firstSentence || "(Chưa có câu nào)"}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{passage.topic.name}</td>
                  <td className="px-4 py-3">{passage.level}</td>
                  <td className="px-4 py-3">{LENGTH_LABELS[passage.length]}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {passage.sentenceCount}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <Badge
                        variant={passage.state === "draft" ? "outline" : "secondary"}
                      >
                        {STATE_LABELS[passage.state]}
                      </Badge>
                      {passage.source === "ai" && (
                        <Badge variant="ghost" title="Do AI viết">
                          AI
                        </Badge>
                      )}
                    </div>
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
