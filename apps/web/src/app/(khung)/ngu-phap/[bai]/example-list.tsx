"use client";

import { useId, useState } from "react";
import { BoldText } from "@/components/bold-text";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { WordAudioButton } from "@/components/word-audio-button";
import type { Accent, GrammarExampleToStudy } from "@flumii/core";
import { cn } from "@/lib/utils";
import { LessonStep } from "./lesson-step";

/**
 * The examples of a Grammar Lesson, each with its audio: the last step
 * unless exercises follow.
 * Their meanings start blurred, so a Learner reads each sentence and
 * guesses first; a tap on one shows it, Hiện nghĩa shows every one.
 */
export function ExampleList({
  id,
  number,
  examples,
  accent,
  last = true,
}: {
  id: string;
  number: number;
  examples: GrammarExampleToStudy[];
  accent: Accent;
  last?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());
  const switchId = useId();

  return (
    <LessonStep
      id={id}
      number={number}
      title="Câu ví dụ"
      last={last}
      side={
        <div className="flex items-center gap-2.5">
          <Switch id={switchId} checked={showAll} onCheckedChange={setShowAll} />
          <Label htmlFor={switchId} className="text-sm font-normal text-muted-foreground">
            Hiện nghĩa
          </Label>
        </div>
      }
    >
      <p className="-mt-2 max-w-prose text-sm text-pretty text-muted-foreground">
        Đọc từng câu và đoán nghĩa trước, rồi bấm vào dòng mờ để kiểm tra.
      </p>
      <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {examples.map((example, i) => {
          const open = showAll || shown.has(i);
          return (
            <li key={i} className="flex items-start gap-3 py-4 pr-2 pl-4 md:gap-4 md:py-5 md:pr-3 md:pl-5">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-lg leading-8 tracking-tight text-pretty md:text-xl" lang="en">
                  <BoldText parts={example.parts} marked />
                </p>
                <div className="relative self-start">
                  <p
                    aria-hidden={!open}
                    className={cn(
                      "text-sm leading-6 text-muted-foreground transition-[filter,opacity] duration-300 ease-out motion-reduce:transition-none",
                      !open && "blur-[4px] select-none",
                    )}
                  >
                    {example.vietnamese}
                  </p>
                  {!open && (
                    <button
                      type="button"
                      onClick={() => setShown((before) => new Set(before).add(i))}
                      className="absolute -inset-x-2 -inset-y-1 cursor-pointer rounded-md outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="sr-only">Xem nghĩa câu {i + 1}</span>
                    </button>
                  )}
                </div>
              </div>
              <WordAudioButton word={example} accent={accent} className="shrink-0" />
            </li>
          );
        })}
      </ol>
    </LessonStep>
  );
}
