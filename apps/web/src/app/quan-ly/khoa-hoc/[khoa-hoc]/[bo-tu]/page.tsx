import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { deckPath, levelLabel } from "@/app/tu-vung-labels";
import { PageHeading, Panel } from "../../../content-parts";
import { OperatorShell } from "../../../operator-shell";
import { COURSES, here } from "../../../trail";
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
  draft: "Người học chưa thấy bộ từ này.",
  published: "Người học thấy bộ từ này trong khoá học.",
  hidden: "Bộ từ không còn hiện trong khoá học.",
} as const;

export default function OperatorDeckPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <OperatorShell trail={[COURSES]}>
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
      trail={[
        COURSES,
        { label: course.title, href: `/quan-ly/khoa-hoc/${course.slug}` },
        here(deck.topic.name),
      ]}
    >
      <PageHeading
        title={deck.topic.name}
        state={deck.state}
        facts={[levelLabel(course.levelScale, deck.level), `${words.length} từ`]}
        note={STATE_NOTES[deck.state]}
        actions={
          <>
            {deck.state === "published" && (
              <Link href={deckPath(deck)} className={buttonVariants({ variant: "outline" })}>
                <ExternalLink />
                Xem như người học
              </Link>
            )}
            {deck.state === "draft" && <DeleteDraftDeckButton courseSlug={course.slug} slug={deck.slug} />}
            <DeckStateActions slug={deck.slug} state={deck.state} wordCount={words.length} />
          </>
        }
      />
      <Panel>
        <EditDeckForm
          slug={deck.slug}
          deck={{ level: deck.level, topicKey: deck.topic.key }}
          levels={course.levels.map((level) => ({
            value: level,
            label: levelLabel(course.levelScale, level),
          }))}
        />
      </Panel>
      <AddWordForm slug={deck.slug} />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Từ trong bộ</h2>
        <DeckWordList slug={deck.slug} words={words} />
      </section>
    </OperatorShell>
  );
}
