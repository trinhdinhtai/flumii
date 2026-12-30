import type { Metadata } from "next";
import { connection } from "next/server";
import { LessonPath } from "@/app/(khung)/ngu-phap/lesson-path";
import { EmptyPath, PathHeader } from "@/app/(khung)/ngu-phap/path-header";
import { GRAMMAR_PATH_METADATA } from "@/lib/search-engines";
import { core } from "@/server/core";
import { VisitorFrame } from "../visitor-frame";

export const metadata: Metadata = GRAMMAR_PATH_METADATA;

// Sent whole rather than streamed into a skeleton, so a search engine reads the lessons without running scripts.
export const instant = false;

/** The grammar path as a Visitor sees it at /ngu-phap: every published lesson, with no progress. */
export default async function VisitorGrammarPage() {
  // Lessons are published at any time, so not while the app is built.
  await connection();
  const path = await core.grammarPathForVisitors();
  return (
    <VisitorFrame address="/ngu-phap">
      <div className="flex w-full flex-col gap-6">
        <PathHeader />
        {path.length === 0 ? <EmptyPath /> : <LessonPath path={path} />}
      </div>
    </VisitorFrame>
  );
}
