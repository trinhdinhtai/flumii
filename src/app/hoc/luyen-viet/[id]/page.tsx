import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { sentencePath, WRITING_PATH, WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "../labels";
import { WritingEditor } from "./writing-editor";

export const metadata: Metadata = { title: "Viết bài · Flumii" };

export default function WritingPage(props: PageProps<"/hoc/luyen-viet/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-6 sm:px-6 lg:max-w-6xl">
      <StudyClock />
      <Suspense fallback={<PageSkeleton />}>
        <Writing {...props} />
      </Suspense>
    </main>
  );
}

async function Writing({ params }: PageProps<"/hoc/luyen-viet/[id]">) {
  const [{ id }, { learner }] = await Promise.all([params, requireLearner()]);
  if (!isUuid(id)) notFound();
  const prompt = await core.openWritingPrompt(learner.id, id);
  if (!prompt) notFound();
  // Dịch câu is written by topic, a sentence at a time, without its English in sight.
  if (prompt.type === "dich-cau") redirect(sentencePath(prompt.topic, prompt.id));

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <Link
          href={WRITING_PATH}
          aria-label="Thoát bài viết"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
        >
          <X />
        </Link>
        <p className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <Badge variant="secondary">
            <span className="sr-only">Trình độ </span>
            {prompt.level}
          </Badge>
          <span>{WRITING_TYPE_NAMES[prompt.type]}</span>
          <span>{WRITING_TOPIC_NAMES[prompt.topic]}</span>
        </p>
      </header>

      <WritingEditor
        promptId={prompt.id}
        draft={prompt.draft}
        minWords={prompt.minWords}
        maxWords={prompt.maxWords}
        ideas={prompt.ideas}
        usefulWords={prompt.usefulWords}
        task={
          <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
            <div className="flex flex-col gap-2">
              <h1 lang="en" className="text-xl font-medium whitespace-pre-line">
                {prompt.english}
              </h1>
              <p className="whitespace-pre-line text-muted-foreground">{prompt.vietnamese}</p>
            </div>
          </section>
        }
      />
    </>
  );
}
