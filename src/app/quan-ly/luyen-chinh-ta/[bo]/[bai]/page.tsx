import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../../bai-doc/labels";
import { OperatorShell } from "../../../operator-shell";
import { LESSON_STATE_LABELS } from "../../labels";
import { DeleteLessonButton, LessonDetailsForm, RenameLessonForm } from "../../lesson-forms";
import {
  GenerateAudioButton,
  HideLessonButton,
  PublishLessonButton,
} from "./lesson-publishing";
import { LinesEditor } from "./lines-editor";

export const metadata: Metadata = {
  title: "Soạn bài chính tả · Quản lý nội dung · Flumii",
  robots: { index: false },
};

// Making a Lesson's audio calls TTS a few dozen times.
export const maxDuration = 60;

type Params = PageProps<"/quan-ly/luyen-chinh-ta/[bo]/[bai]">["params"];

export default function DictationLessonPage({
  params,
}: PageProps<"/quan-ly/luyen-chinh-ta/[bo]/[bai]">) {
  return (
    <OperatorShell back={{ href: "/quan-ly/luyen-chinh-ta", label: "Luyện chính tả" }}>
      <Suspense fallback={<PageSkeleton />}>
        <LessonEditor params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function LessonEditor({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { bo, bai } = await params;
  if (!isUuid(bai)) notFound();
  const [lesson, collections] = await Promise.all([
    operator.getDictationLesson(bai),
    operator.listDictationCollections(),
  ]);
  if (!lesson) notFound();
  if (lesson.collection.slug !== bo) {
    redirect(`/quan-ly/luyen-chinh-ta/${lesson.collection.slug}/${lesson.id}`);
  }
  const draft = lesson.state === "draft";
  const missingAudio = lesson.lines
    .filter((line) => line.english)
    .reduce((sum, line) => sum + Number(!line.audioUk) + Number(!line.audioUs), 0);

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
          <Badge variant={draft ? "outline" : "secondary"}>{LESSON_STATE_LABELS[lesson.state]}</Badge>
        </div>
        <p className="text-muted-foreground">
          {lesson.level} ·{" "}
          <Link href={`/quan-ly/luyen-chinh-ta/${lesson.collection.slug}`} className="underline-offset-4 hover:underline">
            {lesson.collection.name}
          </Link>
        </p>
      </section>
      {draft ? (
        <>
          <LessonDetailsForm
            lessonId={lesson.id}
            collectionSlug={lesson.collection.slug}
            collections={collections}
            title={lesson.title}
            level={lesson.level}
            collectionId={lesson.collection.id}
          />
          <GenerateAudioButton lessonId={lesson.id} missing={missingAudio} />
          <LinesEditor lessonId={lesson.id} lines={lesson.lines} />
          <PublishLessonButton lessonId={lesson.id} again={false} />
          <DeleteLessonButton lessonId={lesson.id} collectionSlug={lesson.collection.slug} />
        </>
      ) : (
        <>
          {lesson.state === "published" ? (
            <HideLessonButton lessonId={lesson.id} />
          ) : (
            <PublishLessonButton lessonId={lesson.id} again />
          )}
          <RenameLessonForm lessonId={lesson.id} title={lesson.title} />
          <LinesEditor lessonId={lesson.id} lines={lesson.lines} locked />
        </>
      )}
    </>
  );
}
