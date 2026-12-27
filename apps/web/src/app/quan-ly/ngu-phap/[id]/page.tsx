import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../bai-doc/labels";
import { PageHeading } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { GRAMMAR, here } from "../../trail";
import { GrammarLessonEditor } from "./lesson-editor";
import {
  GenerateGrammarAudioButton,
  HideGrammarLessonButton,
  PublishGrammarLessonButton,
} from "./lesson-publishing";

export const metadata: Metadata = {
  title: "Soạn bài ngữ pháp · Quản lý nội dung · Flumii",
  robots: { index: false },
};

// Making a lesson's audio calls TTS a few dozen times.
export const maxDuration = 60;

type Params = PageProps<"/quan-ly/ngu-phap/[id]">["params"];

export default function GrammarLessonPage({ params }: PageProps<"/quan-ly/ngu-phap/[id]">) {
  return (
    <OperatorShell trail={[GRAMMAR, here("Soạn bài ngữ pháp")]}>
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function Lesson({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const lesson = await operator.getGrammarLesson(id);
  if (!lesson) notFound();
  const draft = lesson.state === "draft";
  const saved = lesson.examples.filter((example) => example.english).length;
  const missingAudio = lesson.examples
    .filter((example) => example.english)
    .reduce((sum, example) => sum + Number(!example.audioUk) + Number(!example.audioUs), 0);

  return (
    <>
      <PageHeading
        title={lesson.title}
        state={lesson.state}
        facts={[
          lesson.level,
          `${lesson.examples.length} câu ví dụ`,
          `${lesson.exercises.length} câu bài tập`,
        ]}
        note={
          lesson.state === "hidden" &&
          "Người học không thấy bài này. Hiện lại thì bài quay về đúng chỗ trong lộ trình, kèm kết quả cũ của người học."
        }
        actions={
          lesson.state === "published" ? (
            <>
              <Link href={`/ngu-phap/${lesson.slug}`} className={buttonVariants({ variant: "outline" })}>
                <ExternalLink />
                Xem như người học
              </Link>
              <HideGrammarLessonButton lessonId={lesson.id} />
            </>
          ) : (
            // Reasons it could not be published go stale once the lesson changes.
            <PublishGrammarLessonButton key={JSON.stringify(lesson)} lessonId={lesson.id} again={!draft} />
          )
        }
      />
      {draft && <GenerateGrammarAudioButton lessonId={lesson.id} saved={saved} missing={missingAudio} />}
      <GrammarLessonEditor lesson={lesson} />
    </>
  );
}
