import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton } from "@/components/loading";
import { StudyClock } from "@/components/study-clock";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { WRITING_PATH, WRITING_TOPIC_NAMES, WRITING_TYPE_NAMES } from "../labels";
import { WritingEditor } from "./writing-editor";

export const metadata: Metadata = { title: "Viết bài · Flumii" };

export default function WritingPage(props: PageProps<"/hoc/luyen-viet/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-6 sm:px-6">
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

      <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <div className="flex flex-col gap-2">
          <h1 lang="en" className="text-xl font-medium whitespace-pre-line">
            {prompt.english}
          </h1>
          <p className="whitespace-pre-line text-muted-foreground">{prompt.vietnamese}</p>
        </div>
        <p className="text-sm">
          Số từ gợi ý:{" "}
          <span className="font-medium tabular-nums">
            {prompt.minWords}–{prompt.maxWords} từ
          </span>
        </p>
        {prompt.ideas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h2 className="text-sm font-semibold">Ý gợi ý</h2>
            <ul className="list-disc pl-5 text-sm text-muted-foreground">
              {prompt.ideas.map((idea, i) => (
                <li key={i}>{idea}</li>
              ))}
            </ul>
          </div>
        )}
        {prompt.usefulWords.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h2 className="text-sm font-semibold">Từ nên dùng</h2>
            <ul className="flex flex-wrap gap-1.5">
              {prompt.usefulWords.map((word, i) => (
                <li key={i}>
                  <Badge variant="outline" lang="en">
                    {word}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <WritingEditor
        promptId={prompt.id}
        draft={prompt.draft}
        minWords={prompt.minWords}
        maxWords={prompt.maxWords}
      />
    </>
  );
}
