import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { PageHeading, Panel } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { PASSAGES, here } from "../../trail";
import { isUuid, LENGTH_LABELS } from "../labels";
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
    <OperatorShell trail={[PASSAGES, here("Duyệt bài đọc")]}>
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
      <PageHeading
        title={draft ? "Duyệt bài đọc" : "Bài đọc"}
        state={passage.state}
        facts={[passage.level, LENGTH_LABELS[passage.length], passage.topic.name]}
        note={
          draft &&
          "Sửa từng câu, gộp hoặc tách câu ở mỗi bên cho đến khi hai bên khớp nhau từng cặp, rồi đăng."
        }
        actions={
          draft && (
            <>
              <DeleteDraftButton passageId={passage.id} />
              <PublishButton passageId={passage.id} />
            </>
          )
        }
      />
      {draft ? (
        <>
          <Panel>
            <DraftDetailsForm
              passageId={passage.id}
              topics={topics}
              level={passage.level}
              length={passage.length}
              topicId={passage.topic.id}
            />
          </Panel>
          <SentencePairsEditor
            passageId={passage.id}
            english={passage.english}
            vietnamese={passage.vietnamese}
          />
        </>
      ) : (
        <ol className="flex flex-col gap-3">
          {passage.english.map((english, position) => (
            <li
              key={position}
              className="grid gap-2 rounded-xl bg-card p-3 text-sm ring-1 ring-foreground/10 md:grid-cols-[2rem_1fr_1fr] md:gap-4"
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
