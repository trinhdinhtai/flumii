import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bookmark, ChevronRight, List } from "lucide-react";
import { MAX_WORD_LISTS } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { wordListPath } from "@/app/tu-vung-labels";
import { CreateWordListButton } from "@/app/tu-vung/word-list-controls";
import { AddWordButtons } from "@/app/tu-vung/personal-word-controls";
import { TopicsSkeleton } from "@/components/loading";

export const metadata: Metadata = { title: "Sổ tay từ vựng · Flumii" };

export default function MyListsPage() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sổ tay từ vựng</h1>
        <p className="text-muted-foreground">
          Lưu từ vào danh sách của riêng bạn.
        </p>
      </header>
      <Suspense fallback={<TopicsSkeleton />}>
        <WordLists />
      </Suspense>
    </div>
  );
}

async function WordLists() {
  const { learner } = await requireLearner();
  const lists = await core.wordLists(learner.id);
  const own = lists.length - 1;

  return (
    <>
      <AddWordButtons lists={lists} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CreateWordListButton full={own >= MAX_WORD_LISTS} max={MAX_WORD_LISTS} />
        <p className="text-sm text-muted-foreground tabular-nums">
          {own}/{MAX_WORD_LISTS} danh sách
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {lists.map((list) => {
          const Icon = list.saved ? Bookmark : List;
          return (
            <li key={list.id}>
              <Link
                href={wordListPath(list)}
                className="flex items-center gap-3 px-5 py-4 outline-none transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
                >
                  <Icon className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{list.name}</span>
                  <span className="text-sm text-muted-foreground">
                    <span className="tabular-nums">{list.wordCount}</span> từ
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
