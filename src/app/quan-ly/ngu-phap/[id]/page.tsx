import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../bai-doc/labels";
import { OperatorShell } from "../../operator-shell";
import { GRAMMAR_STATE_LABELS } from "../labels";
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
    <OperatorShell back={{ href: "/quan-ly/ngu-phap", label: "Ngữ pháp" }}>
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
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
          <Badge variant={draft ? "outline" : "secondary"}>{GRAMMAR_STATE_LABELS[lesson.state]}</Badge>
        </div>
        <p className="text-muted-foreground">
          {lesson.level} · {lesson.examples.length} câu ví dụ · {lesson.exercises.length} câu bài tập
        </p>
      </section>
      {draft ? (
        <>
          <GrammarLessonEditor lesson={lesson} />
          <GenerateGrammarAudioButton lessonId={lesson.id} saved={saved} missing={missingAudio} />
          {/* Reasons it could not be published go stale once the lesson changes. */}
          <PublishGrammarLessonButton key={JSON.stringify(lesson)} lessonId={lesson.id} />
        </>
      ) : (
        <>
          {lesson.state === "published" ? (
            <>
              <p className="text-muted-foreground">
                Bài đã đăng. Sửa bài đã đăng sẽ có ở bản sau; đổi thứ tự bài ở trang danh sách.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/ngu-phap/${lesson.slug}`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Xem như người học
                  <ArrowRight />
                </Link>
                <HideGrammarLessonButton lessonId={lesson.id} />
              </div>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">
                Bài đã ẩn: người học không thấy bài này. Hiện lại thì bài quay về đúng chỗ trong lộ trình, kèm kết quả
                cũ của người học.
              </p>
              <PublishGrammarLessonButton lessonId={lesson.id} again />
            </>
          )}
        </>
      )}
    </>
  );
}
