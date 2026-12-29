"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { CircleCheck, PartyPopper } from "lucide-react";
import { Message, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { XpEarned } from "@/components/xp-earned";
import type { GrammarReviewToDo } from "@flumii/core";
import { answerGrammarReviewAction, startGrammarReviewAction } from "../actions";
import { ExerciseSession } from "../exercise-session";

/** What every screen of Grammar Review has at its top. */
const HEADER = { backHref: "/ngu-phap", exitLabel: "Thoát ôn câu sai", deckName: "Ngữ pháp", modeName: "Ôn câu sai" };

/** Grammar Review: the exercises due, a few at a time, then how they went and the way to any left. */
export function GrammarReviewView({ review: first }: { review: GrammarReviewToDo }) {
  const [review, setReview] = useState(first);
  // How many times the Learner went on to more, so each begins afresh.
  const [round, setRound] = useState(0);
  const [xp, setXp] = useState(0);
  const [opening, startOpening] = useTransition();
  const total = review.exercises.length;

  if (total === 0) {
    return (
      <>
        <SessionHeader {...HEADER} />
        <Message
          icon={<CircleCheck />}
          title="Không có câu nào đến hạn"
          description="Câu bạn làm sai khi luyện tập sẽ quay lại đây vào ngày hôm sau."
        >
          <Link href={HEADER.backHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Về Ngữ pháp
          </Link>
        </Message>
      </>
    );
  }

  const goOn = () =>
    startOpening(async () => {
      const next = await startGrammarReviewAction();
      setReview(next);
      setXp(0);
      setRound((n) => n + 1);
    });

  return (
    <ExerciseSession
      key={round}
      {...HEADER}
      exercises={review.exercises}
      onAnswer={async (exerciseId, answer) => {
        const { showingId } = review.exercises.find(({ id }) => id === exerciseId)!;
        const saved = await answerGrammarReviewAction(exerciseId, showingId, answer);
        if (!saved.ok) return saved;
        const { xp: earned, ...answered } = saved.result;
        setXp((sum) => sum + earned);
        return { ok: true, answered };
      }}
    >
      {(right) => (
        <Summary right={right} total={total} left={review.due - total} xp={xp} opening={opening} onGoOn={goOn} />
      )}
    </ExerciseSession>
  );
}

/** How the exercises asked went, the lá they earned, and the way to those still due, if any. */
function Summary({
  right,
  total,
  left,
  xp,
  opening,
  onGoOn,
}: {
  right: number;
  total: number;
  /** How many exercises are still due. */
  left: number;
  xp: number;
  opening: boolean;
  onGoOn: () => void;
}) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => result.current?.focus(), []);
  const wrong = total - right;
  const comeBack = wrong > 0 ? ` ${wrong} câu chưa đúng sẽ quay lại vào ngày mai.` : "";
  return (
    <div ref={result} tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Message
        icon={<PartyPopper />}
        title={left > 0 ? "Xong lượt ôn!" : "Đã ôn hết câu đến hạn!"}
        description={`Bạn làm đúng ${right}/${total} câu.${comeBack}`}
        celebrate
      >
        <XpEarned xp={xp} />
        <div className="flex w-full max-w-xs flex-col gap-2">
          {left > 0 && (
            <Button size="lg" className="h-11 px-6" disabled={opening} onClick={onGoOn}>
              {opening ? "Đang mở…" : `Ôn tiếp (còn ${left} câu)`}
            </Button>
          )}
          <Link
            href={HEADER.backHref}
            className={buttonVariants({ variant: left > 0 ? "outline" : "default", size: "lg", className: "h-11 px-6" })}
          >
            Về Ngữ pháp
          </Link>
        </div>
      </Message>
    </div>
  );
}
