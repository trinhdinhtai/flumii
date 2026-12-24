import type { Metadata, Viewport } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { NewWordProvider } from "@/app/new-word-provider";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { DictationSkeleton } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationLessonView } from "./dictation-lesson-view";
import { StudyClock } from "@/components/study-clock";

type Props = PageProps<"/luyen-nghe/[bo]/[bai]">;

export const metadata: Metadata = { title: "Luyện nghe · Flumii" };

// Android lays the page out above its keyboard, so Kiểm tra stays in sight.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

/** A Dictation Lesson being done, full screen like the other study sessions. */
export default function DictationLessonPage({ params }: Props) {
  return (
    <main data-study-session className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-3xl">
      <StudyClock />
      <Suspense fallback={<DictationSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </main>
  );
}

async function Lesson({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { bo, bai } = await params;
  if (!isUuid(bai)) notFound();
  const lesson = await core.openDictationLesson(learner.id, bai);
  if (!lesson) notFound();
  if (lesson.collection.slug !== bo) redirect(`/luyen-nghe/${lesson.collection.slug}/${lesson.id}`);
  return (
    <FreshOnVisit>
      {/* Only the form for a new Word: the Dictionary's Ctrl K stays out, as Ctrl plays the line again. */}
      <NewWordProvider canDraftWords={core.canDraftWords}>
        <DictationLessonView lesson={lesson} />
      </NewWordProvider>
    </FreshOnVisit>
  );
}
