import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CircleCheck, CircleX, PartyPopper, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Direction, DoneSentence } from "@flumii/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  DIRECTION_LABELS,
  directionFromSlug,
  directionSlug,
  sourceLang,
  targetLang,
} from "../../labels";
import { RedoButton } from "./redo-button";
import { RunXpEarned, RunXpProvider } from "./run-xp";
import { TranslationForm } from "./translation-form";
import { PageSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";

export const metadata: Metadata = { title: "Luyện dịch · Flumii" };

export default function PassagePracticePage(
  props: PageProps<"/hoc/luyen-dich/theo-bai/[id]">,
) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-6 sm:px-6">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Practice {...props} />
      </Suspense>
    </main>
  );
}

async function Practice({
  params,
  searchParams,
}: PageProps<"/hoc/luyen-dich/theo-bai/[id]">) {
  const [{ id }, query, { learner }] = await Promise.all([
    params,
    searchParams,
    requireLearner(),
  ]);
  if (!isUuid(id)) notFound();
  const slug = Array.isArray(query["chieu"]) ? query["chieu"][0] : query["chieu"];
  const direction =
    directionFromSlug(slug) ??
    (await core.translationPreferences(learner.id)).direction;

  const practice = await core.passagePractice(learner.id, id, direction);
  if (!practice) notFound();

  const listHref = `/hoc/luyen-dich/theo-bai?chieu=${directionSlug(direction)}&cap-do=${practice.level}`;

  return (
    <RunXpProvider>
      <header className="flex items-center justify-between gap-4">
        <Link
          href={listHref}
          aria-label="Thoát bài đọc"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
        >
          <X />
        </Link>
        <p className="text-right text-sm text-muted-foreground">
          {DIRECTION_LABELS[direction]} · {practice.level} · {practice.topic.name}
          <br />
          <span className="tabular-nums">
            {practice.done.length}/{practice.sentenceCount} câu
          </span>
        </p>
      </header>

      {practice.done.length > 0 && (
        <ol className="flex flex-col gap-3" aria-label="Các câu đã xong">
          {practice.done.map((sentence) => (
            <DoneSentenceItem
              key={sentence.position}
              sentence={sentence}
              direction={direction}
            />
          ))}
        </ol>
      )}

      {practice.current ? (
        <TranslationForm
          key={practice.current.position}
          passageId={practice.passageId}
          direction={direction}
          sentence={practice.current}
          sentenceCount={practice.sentenceCount}
        />
      ) : (
        <section className="flex flex-col items-center gap-4 rounded-2xl px-5 py-8 text-center ring-1 ring-foreground/10">
          <PartyPopper aria-hidden className="size-10 text-primary" />
          <h1 className="text-xl font-semibold tracking-tight">Bạn đã dịch xong bài này!</h1>
          <p className="text-muted-foreground">
            Đúng {practice.done.filter((s) => s.correct).length}/{practice.sentenceCount} câu.
          </p>
          <RunXpEarned />
          <div className="grid w-full max-w-sm grid-cols-2 gap-3">
            <RedoButton passageId={practice.passageId} direction={direction} />
            <Link
              href={listHref}
              className={buttonVariants({ className: "h-11" })}
            >
              Chọn bài khác
            </Link>
          </div>
        </section>
      )}
    </RunXpProvider>
  );
}

function DoneSentenceItem({
  sentence,
  direction,
}: {
  sentence: DoneSentence;
  direction: Direction;
}) {
  const last = sentence.attempts.at(-1);
  return (
    <li className="flex flex-col gap-1.5 rounded-xl p-3 text-sm ring-1 ring-foreground/10">
      <p lang={sourceLang(direction)} className="font-medium">
        {sentence.text}
      </p>
      {last && (
        <p className="flex items-start gap-1.5">
          {sentence.correct ? (
            <CircleCheck aria-label="Đúng" className="mt-0.5 size-4 shrink-0 text-primary" />
          ) : (
            <CircleX aria-label="Hết lần thử" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
          <span lang={targetLang(direction)}>{last}</span>
        </p>
      )}
      {!sentence.correct && sentence.acceptedTranslations.length > 0 && (
        <p className="text-muted-foreground">
          Đáp án: <span lang={targetLang(direction)}>{sentence.acceptedTranslations[0]}</span>
        </p>
      )}
    </li>
  );
}
