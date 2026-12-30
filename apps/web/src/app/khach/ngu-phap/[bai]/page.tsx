import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LogIn } from "lucide-react";
import type { Accent } from "@flumii/core";
import { PageTrail, GRAMMAR } from "@/app/(khung)/@thanh/page-trail";
import { ExerciseCard } from "@/app/(khung)/ngu-phap/[bai]/exercise-card";
import { LessonArticle } from "@/app/(khung)/ngu-phap/[bai]/lesson-article";
import { signInPath } from "@/lib/return-path";
import { breadcrumbData, lessonMetadata, SITE_ORIGIN } from "@/lib/search-engines";
import { core } from "@/server/core";
import { VisitorFrame } from "../../visitor-frame";

type Props = PageProps<"/khach/ngu-phap/[bai]">;

/** What a Learner who has not chosen in Cài đặt hears too. */
const VISITOR_ACCENT: Accent = "uk";

// Sent whole, like the path.
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return lessonMetadata(await core.grammarLesson((await params).bai));
}

/** A Grammar Lesson as a Visitor reads it at /ngu-phap/[bai]: all of it but the exercises, which need an account. */
export default async function VisitorGrammarLessonPage({ params }: Props) {
  const { bai } = await params;
  const [lesson, path] = await Promise.all([core.grammarLesson(bai), core.grammarPathForVisitors()]);
  if (!lesson) notFound();
  const address = `/ngu-phap/${lesson.slug}`;
  const trail = [GRAMMAR, { label: lesson.title, href: address }];
  return (
    <VisitorFrame address={address}>
      <div className="flex w-full flex-col gap-6">
        <PageTrail home={false} trail={trail} />
        <script
          type="application/ld+json"
          // "<" escaped, so no title can close the script.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData(trail, SITE_ORIGIN)).replaceAll("<", "\\u003c") }}
        />
        <LessonArticle lesson={lesson} path={path} accent={VISITOR_ACCENT} exercises={<SignInToPractise address={address} />} />
      </div>
    </VisitorFrame>
  );
}

/** Where a Learner has the way into the exercises: signing in, then back to this lesson. */
function SignInToPractise({ address }: { address: string }) {
  return (
    <ExerciseCard href={signInPath(address)} icon={LogIn} title="Đăng nhập để luyện tập">
      Miễn phí. Làm bài có chấm ngay và giải thích, Flumii lưu điểm cho bạn.
    </ExerciseCard>
  );
}
