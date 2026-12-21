import { Suspense } from "react";
import { core } from "@/server/core";
import {
  BreadcrumbSkeleton,
  courseCrumb,
  VOCABULARY,
  PageBar,
  PageTrail,
} from "../../page-trail";

type Props = PageProps<"/tu-vung/[khoa-hoc]">;

/** Từ vựng › the Course. */
export default function CourseBar({ params }: Props) {
  return (
    <PageBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <CourseTrail params={params} />
      </Suspense>
    </PageBar>
  );
}

async function CourseTrail({ params }: { params: Props["params"] }) {
  const course = await core.getCourse((await params)["khoa-hoc"]);
  // The page itself answers an unknown Course with its not-found page.
  if (!course) return null;
  return <PageTrail trail={[VOCABULARY, courseCrumb(course)]} />;
}
