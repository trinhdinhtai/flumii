import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Bookmark, GraduationCap, List, Repeat } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  SAVED_LIST_SLUG,
  wordListLearnPath,
  wordListPath,
  wordListPracticePath,
} from "@/app/tu-vung-labels";
import { LearnModeDialog } from "@/components/learn-mode-dialog";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { WordListMenu } from "@/app/tu-vung/word-list-controls";
import { AddWordButtons } from "@/app/tu-vung/personal-word-controls";
import { WordsSkeleton } from "@/components/loading";
import { WordListView } from "./word-list-view";

type Props = PageProps<"/tu-vung/so-tay/[danh-sach]">;

export const metadata: Metadata = { title: "Danh sách từ · Flumii" };

/** One of the Learner's Word Lists and its Words, newest saved first. */
export default function WordListPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Suspense fallback={<WordsSkeleton />}>
        <WordListWords params={params} />
      </Suspense>
    </div>
  );
}

async function WordListWords({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const segment = (await params)["danh-sach"];
  const list = await wordListOf(learner.id, segment);
  if (!list) notFound();
  // Đã lưu has one address, /tu-vung/so-tay/da-luu, not its id as well.
  if (list.saved && segment !== SAVED_LIST_SLUG) redirect(wordListPath(list));
  const learned = list.words.filter((w) => w.learned).length;
  const [lists, holding] = await Promise.all([
    core.wordLists(learner.id),
    core.listsHoldingWords(
      learner.id,
      list.words.map((w) => w.id),
    ),
  ]);
  const otherLists = lists
    .filter((l) => l.id !== list.id)
    .map(({ id, name, saved }) => ({ id, name, saved }));

  const total = list.words.length;
  const Icon = list.saved ? Bookmark : List;

  return (
    <>
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
          >
            <Icon className="size-6" />
          </span>
          <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight break-words text-balance">
            {list.name}
          </h1>
          <WordListMenu
            list={{ ...list, wordCount: list.words.length }}
            otherLists={otherLists}
          />
        </div>
        {total > 0 && (
          <>
            <Progress
              value={learned}
              max={total}
              aria-valuetext={`${learned}/${total} từ đã học`}
            >
              <ProgressLabel>Đã học</ProgressLabel>
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {learned}/{total} từ
              </span>
            </Progress>
            <div className="flex flex-wrap gap-2">
              {learned < total && (
                <LearnModeDialog
                  topicName={list.name}
                  href={wordListLearnPath(list)}
                  description="Chọn kiểu học từ mới cho danh sách này."
                  className={buttonVariants({ size: "lg" })}
                >
                  <GraduationCap aria-hidden />
                  Học từ mới
                </LearnModeDialog>
              )}
              {learned > 0 && (
                <LearnModeDialog
                  topicName={list.name}
                  href={wordListPracticePath(list)}
                  practice
                  description="Luyện các từ đã học trong danh sách để nhớ chắc hơn; lịch ôn tập không đổi."
                  className={buttonVariants({ size: "lg", variant: "outline" })}
                >
                  <Repeat aria-hidden />
                  Luyện lại
                </LearnModeDialog>
              )}
              <div className="max-sm:w-full sm:ml-auto">
                <AddWordButtons listId={list.id} />
              </div>
            </div>
          </>
        )}
      </header>

      {total === 0 ? (
        <Empty className="rounded-2xl bg-card px-2 py-12 ring-1 ring-foreground/10">
          <EmptyHeader>
            <EmptyTitle className="text-base">Danh sách chưa có từ nào</EmptyTitle>
            <EmptyDescription>
              Tìm và lưu từ có sẵn trong từ điển, hoặc tự viết từ thư viện chưa có.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AddWordButtons listId={list.id} />
          </EmptyContent>
        </Empty>
      ) : (
        <WordListView
          listId={list.id}
          words={list.words}
          accent={learner.accent}
          otherLists={otherLists}
          holding={holding}
        />
      )}
    </>
  );
}
