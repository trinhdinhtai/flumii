import { Suspense } from "react";
import { core } from "@/server/core";
import { BreadcrumbSkeleton, GRAMMAR, PageBar, PageTrail } from "../../page-trail";

type Props = PageProps<"/ngu-phap/[bai]">;

/** Ngữ pháp › the Grammar Lesson. */
export default function GrammarLessonBar({ params }: Props) {
  return (
    <PageBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <LessonTrail params={params} />
      </Suspense>
    </PageBar>
  );
}

async function LessonTrail({ params }: { params: Props["params"] }) {
  const lesson = await core.grammarLesson((await params).bai);
  // The page itself answers an unknown lesson with its not-found page.
  if (!lesson) return null;
  return <PageTrail trail={[GRAMMAR, { label: lesson.title, href: `/ngu-phap/${lesson.slug}` }]} />;
}
