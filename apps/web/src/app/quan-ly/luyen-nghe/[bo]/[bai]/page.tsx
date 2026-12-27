import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { SONG_COLLECTION_SLUG } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { isUuid } from "../../../bai-doc/labels";
import { PageHeading, Panel } from "../../../content-parts";
import { OperatorShell } from "../../../operator-shell";
import { collectionTrail } from "../../../trail";
import { DeleteLessonButton, LessonDetailsForm, RenameLessonForm } from "../../lesson-forms";
import {
  GenerateAudioButton,
  HideLessonButton,
  PublishLessonButton,
} from "./lesson-publishing";
import { LinesEditor } from "./lines-editor";
import { SongTiming } from "./song-timing";
import { SongVideo } from "./song-video";

export const metadata: Metadata = {
  title: "Soạn bài nghe · Quản lý nội dung · Flumii",
  robots: { index: false },
};

// Making a Lesson's audio calls TTS a few dozen times.
export const maxDuration = 60;

type Params = PageProps<"/quan-ly/luyen-nghe/[bo]/[bai]">["params"];

export default function DictationLessonPage({
  params,
}: PageProps<"/quan-ly/luyen-nghe/[bo]/[bai]">) {
  return (
    <OperatorShell trail={collectionTrail(params, "Soạn bài nghe")}>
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
    redirect(`/quan-ly/luyen-nghe/${lesson.collection.slug}/${lesson.id}`);
  }
  const draft = lesson.state === "draft";
  const header = (
    <PageHeading
      title={lesson.title}
      state={lesson.state}
      facts={[lesson.level, lesson.song?.artist, `${lesson.lines.length} ${lesson.song ? "dòng" : "câu"}`]}
      actions={
        lesson.state === "published" ? (
          <HideLessonButton lessonId={lesson.id} />
        ) : (
          <>
            {draft && <DeleteLessonButton lessonId={lesson.id} collectionSlug={lesson.collection.slug} />}
            <PublishLessonButton lessonId={lesson.id} again={!draft} />
          </>
        )
      }
    />
  );

  if (lesson.song) {
    // A Song Lesson's lines come from its lyrics and are heard from its
    // video, so it has no audio to make and stays in Học qua bài hát. A
    // draft's lines are marked against its video before it is published.
    const songTitle = `${lesson.title}, ${lesson.song.artist}`;
    return (
      <>
        {header}
        <Panel>
          <RenameLessonForm lessonId={lesson.id} title={lesson.title} description={lesson.description} />
        </Panel>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="lg:sticky lg:top-20">
            {draft ? (
              <SongTiming
                lessonId={lesson.id}
                videoId={lesson.song.videoId}
                title={songTitle}
                lines={lesson.lines}
              />
            ) : (
              <SongVideo videoId={lesson.song.videoId} title={songTitle} />
            )}
          </div>
          <LinesEditor lessonId={lesson.id} lines={lesson.lines} locked={!draft} song />
        </div>
      </>
    );
  }

  const missingAudio = lesson.lines
    .filter((line) => line.english)
    .reduce((sum, line) => sum + Number(!line.audioUk) + Number(!line.audioUs), 0);

  return (
    <>
      {header}
      {draft ? (
        <>
          <Panel>
            <LessonDetailsForm
              lessonId={lesson.id}
              collectionSlug={lesson.collection.slug}
              // Học qua bài hát holds Song Lessons only.
              collections={collections.filter((c) => c.slug !== SONG_COLLECTION_SLUG)}
              title={lesson.title}
              description={lesson.description}
              level={lesson.level}
              collectionId={lesson.collection.id}
            />
          </Panel>
          <GenerateAudioButton lessonId={lesson.id} missing={missingAudio} />
          <LinesEditor lessonId={lesson.id} lines={lesson.lines} />
        </>
      ) : (
        <>
          <Panel>
            <RenameLessonForm lessonId={lesson.id} title={lesson.title} description={lesson.description} />
          </Panel>
          <LinesEditor lessonId={lesson.id} lines={lesson.lines} locked />
        </>
      )}
    </>
  );
}
