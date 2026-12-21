import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { isUuid, LENGTH_LABELS, STATE_LABELS } from "../labels";
import {
  DeleteDraftButton,
  DraftDetailsForm,
  PublishButton,
} from "./draft-actions";
import { SentencePairsEditor } from "./sentence-pairs-editor";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = {
  title: "Duyệt bài đọc · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/bai-doc/[id]">["params"];

export default function PassagePage({
  params,
}: PageProps<"/quan-ly/bai-doc/[id]">) {
  return (
    <OperatorShell back={{ href: "/quan-ly/bai-doc", label: "Bài đọc" }}>
      <Suspense fallback={<PageSkeleton />}>
        <PassageReview params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function PassageReview({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [passage, topics] = await Promise.all([
    operator.getPassage(id),
    operator.listTopics(),
  ]);
  if (!passage) notFound();
  const draft = passage.state === "draft";

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {draft ? "Duyệt bài đọc" : "Bài đọc"}
          </h1>
          <Badge variant={draft ? "outline" : "secondary"}>
            {STATE_LABELS[passage.state]}
          </Badge>
        </div>
        <p className="text-muted-foreground">
          {draft
            ? "Sửa từng câu, gộp hoặc tách câu ở mỗi bên cho đến khi hai bên khớp nhau từng cặp, rồi đăng."
            : `${passage.level} · ${LENGTH_LABELS[passage.length]} · ${passage.topic.name}`}
        </p>
      </section>
      {draft ? (
        <>
          <DraftDetailsForm
            passageId={passage.id}
            topics={topics}
            level={passage.level}
            length={passage.length}
            topicId={passage.topic.id}
          />
          <SentencePairsEditor
            passageId={passage.id}
            english={passage.english}
            vietnamese={passage.vietnamese}
          />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <PublishButton passageId={passage.id} />
            <DeleteDraftButton passageId={passage.id} />
          </div>
        </>
      ) : (
        <ol className="flex flex-col gap-3">
          {passage.english.map((english, position) => (
            <li
              key={position}
              className="grid gap-2 rounded-xl p-3 text-sm ring-1 ring-foreground/10 md:grid-cols-[2rem_1fr_1fr] md:gap-4"
            >
              <span className="text-muted-foreground tabular-nums">
                {position + 1}
              </span>
              <p lang="en">{english}</p>
              <p>{passage.vietnamese[position]}</p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
