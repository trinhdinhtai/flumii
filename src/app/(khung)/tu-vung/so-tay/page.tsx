import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cache, Suspense } from "react";
import { Bookmark, ChevronRight, CircleCheck, List } from "lucide-react";
import { MAX_WORD_LISTS, type WordListSummary } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { wordListPath } from "@/app/tu-vung-labels";
import { CreateWordListButton } from "@/app/tu-vung/word-list-controls";
import { AddWordButtons } from "@/app/tu-vung/personal-word-controls";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { AddWordButtonsSkeleton, WordListsSkeleton } from "@/components/loading";

export const metadata: Metadata = { title: "Sổ tay từ vựng · Flumii" };

/** The Learner's Word Lists, read once for the buttons and the lists both. */
const learnerLists = cache(async () => {
  const { learner } = await requireLearner();
  return core.wordLists(learner.id);
});

/** Whether none of the Learner's lists holds a Word yet. */
function isEmpty(lists: WordListSummary[]) {
  return lists.every((list) => list.wordCount === 0);
}

/**
 * Sổ tay từ vựng: adding Words heads the page, as what it is for, then the
 * Word Lists as cards with how far the Learner has learned each. Until a
 * list holds a Word, the page says how to begin in place of the buttons.
 */
export default function MyListsPage() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Sổ tay từ vựng</h1>
          <p className="text-muted-foreground">Lưu từ vào danh sách của riêng bạn.</p>
        </div>
        <Suspense fallback={<AddWordButtonsSkeleton />}>
          <HeaderButtons />
        </Suspense>
      </header>
      <Suspense fallback={<WordListsSkeleton />}>
        <WordLists />
      </Suspense>
    </div>
  );
}

async function HeaderButtons() {
  const lists = await learnerLists();
  // An empty notebook offers them in its welcome instead.
  return isEmpty(lists) ? null : <AddWordButtons primary lists={lists} />;
}

async function WordLists() {
  const lists = await learnerLists();
  // "Đã lưu" is always there and is not one of the Learner's own.
  const own = lists.length - 1;

  return (
    <>
      {isEmpty(lists) && <Welcome lists={lists} />}
      <section aria-labelledby="danh-sach-cua-ban" className="flex flex-col gap-4">
        <h2 id="danh-sach-cua-ban" className="font-semibold">
          Danh sách của bạn
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <WordListCard list={list} />
            </li>
          ))}
          <li>
            <CreateWordListButton own={own} max={MAX_WORD_LISTS} />
          </li>
        </ul>
      </section>
    </>
  );
}

/** What a Learner with no Word saved yet sees first: the two ways to begin. */
function Welcome({ lists }: { lists: WordListSummary[] }) {
  return (
    <Empty className="gap-5 rounded-2xl bg-card px-6 py-10 ring-1 ring-foreground/10">
      <Image
        src="/mascot-chao.svg"
        alt=""
        aria-hidden
        width={113}
        height={134}
        className="h-auto w-24"
      />
      <EmptyHeader>
        <EmptyTitle className="text-lg">Bắt đầu sổ tay của bạn</EmptyTitle>
        <EmptyDescription className="text-pretty">
          Tìm và lưu từ có sẵn trong từ điển, hoặc tự viết từ thư viện chưa có.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="max-w-none">
        <AddWordButtons primary lists={lists} />
      </EmptyContent>
    </Empty>
  );
}

/** A Word List as a card: its name, how many of its Words are learned, and a bar for it. */
function WordListCard({ list }: { list: WordListSummary }) {
  const Icon = list.saved ? Bookmark : List;
  const { wordCount, learnedCount } = list;
  const done = wordCount > 0 && learnedCount >= wordCount;
  const share = wordCount > 0 ? learnedCount / wordCount : 0;

  return (
    <Link
      href={wordListPath(list)}
      className="group flex h-full flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow,background-color] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[box-shadow,background-color,scale] motion-safe:active:scale-[0.99]"
    >
      <span className="flex items-start gap-3">
        <span
          aria-hidden
          // Amber marks selection, not decoration (DESIGN.md): icons rest neutral.
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70 transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground"
        >
          <Icon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold tracking-tight">{list.name}</span>
          {done ? (
            <span className="text-sm font-medium tabular-nums">
              <CircleCheck
                aria-hidden
                className="mr-1 inline size-3.5 align-[-0.15em] text-primary"
              />
              Đã học hết <span className="whitespace-nowrap">{wordCount} từ</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground tabular-nums">
              {wordCount === 0
                ? "Chưa có từ nào"
                : learnedCount > 0
                  ? `Đã học ${learnedCount}/${wordCount} từ`
                  : `${wordCount} từ`}
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      </span>
      <span aria-hidden className="mt-auto block h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
    </Link>
  );
}
