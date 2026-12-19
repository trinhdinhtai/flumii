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
import { WordListsSkeleton } from "@/components/loading";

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
      <Suspense fallback={<WordListsSkeleton />}>
        <WordLists />
      </Suspense>
    </div>
  );
}

async function WordLists() {
  const { learner } = await requireLearner();
  const lists = await core.wordLists(learner.id);
  const own = lists.length - 1;
  const full = own >= MAX_WORD_LISTS;

  return (
    <>
      {/* Adding Words is what the page is for, so it is the amber action. */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <AddWordButtons primary lists={lists} />
          <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between sm:ml-auto">
            <p className="text-sm text-muted-foreground tabular-nums">
              {own}/{MAX_WORD_LISTS} danh sách
            </p>
            <CreateWordListButton full={full} describedBy="du-danh-sach" />
          </div>
        </div>
        {full && (
          <p id="du-danh-sach" className="text-sm text-muted-foreground sm:text-right">
            Bạn đã có đủ {MAX_WORD_LISTS} danh sách. Hãy xoá bớt một danh sách để tạo thêm.
          </p>
        )}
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
