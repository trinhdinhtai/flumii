"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { PartyPopper, RotateCcw } from "lucide-react";
import { Message } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { XpEarned } from "@/components/xp-earned";
import type { MixedGrammarRunCompleted, MixedGrammarRunToDo } from "@flumii/core";
import { answerMixedGrammarExerciseAction } from "../../actions";
import { ExerciseSession } from "../../exercise-session";

const BACK_HREF = "/ngu-phap/on-tap-tron";

/** A Mixed Grammar Run: its exercises one at a time, each telling its Grammar Point once answered, then its score. */
export function MixedGrammarRunView({ run }: { run: MixedGrammarRunToDo }) {
  const router = useRouter();
  const [completed, setCompleted] = useState<MixedGrammarRunCompleted | null>(null);
  const [redoing, startRedo] = useTransition();

  return (
    <ExerciseSession
      exercises={run.exercises}
      backHref={BACK_HREF}
      exitLabel="Thoát ôn tập trộn"
      deckName={run.name}
      modeName="Ôn tập trộn"
      onAnswer={async (exerciseId, answer) => {
        const saved = await answerMixedGrammarExerciseAction(run.runId, exerciseId, answer);
        if (!saved.ok) return saved;
        const { completed, point, ...answered } = saved.result;
        if (completed) setCompleted(completed);
        return { ok: true, answered, point };
      }}
    >
      {/* The last answer completes the run, so there is always how it went by now. */}
      {() => completed && <Summary run={completed} redoing={redoing} onRedo={() => startRedo(() => router.refresh())} />}
    </ExerciseSession>
  );
}

/** How the run went: right of all, the best score of the group, the lá it earned, and what to do next. */
function Summary({
  run: { right, total, best, xp },
  redoing,
  onRedo,
}: {
  run: MixedGrammarRunCompleted;
  redoing: boolean;
  onRedo: () => void;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);
  const wrong = total - right;
  const comeBack = wrong > 0 ? ` ${wrong} câu chưa đúng sẽ vào Ôn câu sai từ ngày mai.` : "";
  return (
    <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Message
        icon={<PartyPopper />}
        title="Xong lượt ôn tập trộn!"
        description={`Bạn làm đúng ${right}/${total} câu. Điểm cao nhất của nhóm này: ${best.right}/${best.total}.${comeBack}`}
        celebrate
      >
        <XpEarned xp={xp} />
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Link href={BACK_HREF} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Chọn nhóm khác
          </Link>
          <Button variant="outline" size="lg" className="h-11 px-6" disabled={redoing} onClick={onRedo}>
            <RotateCcw />
            {redoing ? "Đang mở…" : "Làm lượt mới"}
          </Button>
        </div>
      </Message>
    </div>
  );
}
