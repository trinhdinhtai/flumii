import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { deckLabel, partOfSpeechLabel } from "@/app/tu-vung-labels";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { DECK_STATE_LABELS } from "../../khoa-hoc/labels";
import {
  DeleteLibraryWordButton,
  EditLibraryWordForm,
} from "./library-word-editor";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Từ trong thư viện · Flumii",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/thu-vien-tu/[id]">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function LibraryWordPage({ params }: Props) {
  return (
    <OperatorShell back={{ href: "/quan-ly", label: "Quản lý nội dung" }}>
      <Suspense fallback={<PageSkeleton />}>
        <LibraryWordEditor params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function LibraryWordEditor({ params }: { params: Props["params"] }) {
  const operator = await requireOperator();
  const { id } = await params;
  const details = UUID.test(id) ? await operator.getLibraryWord(id) : null;
  if (!details) notFound();
  const { word, decks, hasCards } = details;

  return (
    <>
      <section className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">Thư viện từ</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {word.term}{" "}
          <span className="text-lg font-normal text-muted-foreground">
            ({partOfSpeechLabel(word.partOfSpeech)})
          </span>
        </h1>
      </section>
      <EditLibraryWordForm id={word.id} word={word} deckCount={decks.length} />
      <section className="flex flex-col gap-3 border-t border-foreground/10 pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          {decks.length > 0 ? (
            <>
              Có trong <span className="tabular-nums">{decks.length}</span> bộ từ
            </>
          ) : (
            "Chưa có trong bộ từ nào"
          )}
        </h2>
        {decks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {decks.map((deck) => (
              <li key={deck.slug} className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/quan-ly/khoa-hoc/${deck.course.slug}/${deck.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {deckLabel(deck)}
                </Link>
                <Badge variant={deck.state === "published" ? "secondary" : "outline"}>
                  {DECK_STATE_LABELS[deck.state]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="border-t border-foreground/10 pt-6">
        <DeleteLibraryWordButton id={word.id} hasCards={hasCards} />
      </section>
    </>
  );
}
