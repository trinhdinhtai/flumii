import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../operator-shell";
import { CollectionControls, CreateCollectionForm } from "./collection-controls";

export const metadata: Metadata = {
  title: "Luyện nghe · Quản lý nội dung · Flumii",
  robots: { index: false },
};

export default function DictationCollectionsPage() {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện nghe</h1>
        <p className="text-muted-foreground">
          Mỗi bộ bài nghe gom các bài nghe cùng loại. Người học thấy các bộ theo thứ tự dưới đây.
        </p>
      </section>
      <Suspense fallback={<PageSkeleton />}>
        <CollectionList />
      </Suspense>
      <CreateCollectionForm />
    </OperatorShell>
  );
}

async function CollectionList() {
  const operator = await requireOperator();
  const collections = await operator.listDictationCollections();

  if (collections.length === 0) {
    return <p className="text-muted-foreground">Chưa có bộ bài nghe nào.</p>;
  }

  return (
    <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
      {collections.map((collection, index) => (
        <li key={collection.id} className="flex items-center gap-2 pr-2">
          <Link
            href={`/quan-ly/luyen-chinh-ta/${collection.slug}`}
            className="flex flex-1 items-center gap-4 rounded-xl px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex-1 font-medium">{collection.name}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {collection.lessonCount} bài
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
          <CollectionControls
            collection={collection}
            first={index === 0}
            last={index === collections.length - 1}
          />
        </li>
      ))}
    </ul>
  );
}
