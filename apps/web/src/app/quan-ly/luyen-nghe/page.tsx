import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/loading";
import { requireOperator } from "@/server/session";
import { EmptyList, PageHeading, ROW_LINK, RowList } from "../content-parts";
import { OperatorShell } from "../operator-shell";
import { DICTATION } from "../trail";
import { CollectionControls, CreateCollectionForm } from "./collection-controls";

export const metadata: Metadata = {
  title: "Luyện nghe · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function DictationCollectionsPage() {
  return (
    <OperatorShell trail={[DICTATION]}>
      <PageHeading
        title="Luyện nghe"
        note="Mỗi bộ bài nghe gom các bài nghe cùng loại. Người học thấy các bộ theo thứ tự dưới đây."
        actions={<CreateCollectionForm />}
      />
      <Suspense fallback={<ListSkeleton />}>
        <CollectionList />
      </Suspense>
    </OperatorShell>
  );
}

async function CollectionList() {
  const operator = await requireOperator();
  const collections = await operator.listDictationCollections();

  if (collections.length === 0) {
    return <EmptyList title="Chưa có bộ bài nghe nào" description="Thêm bộ đầu tiên, rồi soạn bài nghe trong đó." />;
  }

  return (
    <RowList>
      {collections.map((collection, index) => (
        <li key={collection.id} className="flex items-center">
          <Link href={`/quan-ly/luyen-nghe/${collection.slug}`} className={ROW_LINK}>
            <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
              <span className="flex-1 font-medium">{collection.name}</span>
              <span className="text-sm text-muted-foreground tabular-nums">{collection.lessonCount} bài</span>
            </span>
          </Link>
          <CollectionControls
            collection={collection}
            first={index === 0}
            last={index === collections.length - 1}
          />
        </li>
      ))}
    </RowList>
  );
}
