import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { requireOperator } from "@/server/session";
import { deckPath, levelLabel } from "@/app/tu-vung-labels";
import { OperatorShell } from "../../../operator-shell";
import { DECK_STATE_LABELS } from "../../labels";
import {
  DeckStateActions,
  DeleteDraftDeckButton,
  EditDeckForm,
} from "./deck-editor";
import { AddWordForm, DeckWordList } from "./deck-words";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Bộ từ · Flumii",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/khoa-hoc/[khoa-hoc]/[bo-tu]">;

const STATE_NOTES = {
  draft: "Bản nháp: người học chưa thấy bộ từ này.",
  published: "Người học thấy bộ từ này trong khoá học.",
  hidden: "Đã ẩn: bộ từ không còn hiện trong khoá học.",
} as const;

export default function OperatorDeckPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <OperatorShell>
          <PageSkeleton />
        </OperatorShell>
      }
    >
      <DeckEditor params={params} />
    </Suspense>
  );
}

async function DeckEditor({ params }: { params: Props["params"] }) {
  const operator = await requireOperator();
  const { "khoa-hoc": courseSlug, "bo-tu": slug } = await params;
  const [course, deck] = await Promise.all([
    operator.getCourse(courseSlug),
    operator.getCuratedDeckSummary(slug),
  ]);
  if (!course || !deck || deck.course.slug !== course.slug) notFound();
  const words = await operator.deckWords(deck.slug);

  return (
    <OperatorShell
      back={{ href: `/quan-ly/khoa-hoc/${course.slug}`, label: course.title }}
    >
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {deck.topic.name}{" "}
            <span className="font-normal text-muted-foreground">
              · {levelLabel(course.levelScale, deck.level)}
            </span>
          </h1>
          <Badge variant={deck.state === "published" ? "secondary" : "outline"}>
            {DECK_STATE_LABELS[deck.state]}
          </Badge>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span>{STATE_NOTES[deck.state]}</span>
          {deck.state === "published" && (
            <Link
              href={deckPath(deck)}
              className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline"
            >
              Xem như người học
              <ExternalLink aria-hidden className="size-3.5" />
            </Link>
          )}
        </p>
      </section>
      <EditDeckForm
        slug={deck.slug}
        deck={{ level: deck.level, topicKey: deck.topic.key }}
        levels={course.levels.map((level) => ({
          value: level,
          label: levelLabel(course.levelScale, level),
        }))}
      />
      <section className="flex flex-col gap-3 border-t border-foreground/10 pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          <span className="tabular-nums">{words.length}</span> từ trong bộ
        </h2>
        <DeckWordList slug={deck.slug} words={words} />
        <AddWordForm slug={deck.slug} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <DeckStateActions slug={deck.slug} state={deck.state} wordCount={words.length} />
          {deck.state === "draft" && (
            <DeleteDraftDeckButton courseSlug={course.slug} slug={deck.slug} />
          )}
        </div>
      </section>
    </OperatorShell>
  );
}
