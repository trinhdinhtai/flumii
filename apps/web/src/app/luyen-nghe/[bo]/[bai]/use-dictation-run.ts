import { useState } from "react";
import type { DictationAnswer, DictationLineState, DictationOutcome, DictationProgress } from "@flumii/core";
import { saveDictationLineAction, type SaveDictationLineState } from "../../actions";

type Outcomes = DictationProgress["outcomes"];

/** Why lines are not saved, and whether saving them again may help; if not, the page is out of date. */
export type SaveProblem = { message: string; canRetry: boolean };

const NOT_SAVED = "Chưa lưu được kết quả. Hãy kiểm tra kết nối mạng rồi thử lại.";
const REDONE_ELSEWHERE = "Bài này đã được làm lại ở nơi khác nên chưa lưu được. Hãy tải lại trang để làm tiếp.";

/** How many of the lines are typed: a song's repeated lines are not. */
export function typedLineCount(outcomes: readonly DictationLineState[]): number {
  return outcomes.filter((outcome) => outcome !== "repeated").length;
}

/** `outcomes` with one more for the line at `index`, unless it has one: the first stays. */
export function withOutcome(outcomes: Outcomes, index: number, outcome: DictationOutcome): Outcomes {
  return outcomes.map((first, i) => (i === index ? (first ?? outcome) : first));
}

/**
 * The Learner's Dictation Run of a lesson. Each line shows its outcome at
 * once and is saved behind it; one that could not be saved is kept to try
 * again.
 */
export function useDictationRun(lessonId: string, initial: DictationProgress) {
  const [progress, setProgress] = useState(initial);
  /** How many lines are being saved now. */
  const [saving, setSaving] = useState(0);
  /** What was not saved, by line. */
  const [unsaved, setUnsaved] = useState<ReadonlyMap<number, DictationAnswer>>(new Map());
  const [problem, setProblem] = useState<SaveProblem | null>(null);
  /** The lá completing this run earned, once its last line is saved. */
  const [xp, setXp] = useState(0);

  async function save(position: number, answer: DictationAnswer) {
    setSaving((n) => n + 1);
    const { run } = progress;
    const saved: SaveDictationLineState | null = await saveDictationLineAction(
      { lessonId, run, position },
      answer,
    ).catch(() => null);
    setSaving((n) => n - 1);
    // Completed and redone on another device, this run takes no more lines.
    if (!saved?.ok || saved.progress.run !== run) {
      setUnsaved((before) => new Map(before).set(position, answer));
      setProblem(
        saved
          ? { message: saved.ok ? REDONE_ELSEWHERE : saved.error, canRetry: false }
          : { message: NOT_SAVED, canRetry: true },
      );
      return;
    }
    if (saved.xp > 0) setXp(saved.xp);
    setProgress((before) => ({
      ...saved.progress,
      // Lines still being saved keep the outcome shown here.
      outcomes: saved.progress.outcomes.map((outcome, i) => outcome ?? before.outcomes[i]),
    }));
  }

  return {
    ...progress,
    xp,
    /** Whether every line has an outcome, but the repeated lines of a song. */
    complete: !progress.outcomes.includes(null),
    /** Whether every outcome shown is saved. */
    settled: saving === 0 && unsaved.size === 0,
    /** Why some lines are not saved, until they are tried again. */
    problem: unsaved.size > 0 ? problem : null,
    /** Gives a line its outcome and saves it; the first one it gets stays. */
    record(position: number, answer: DictationAnswer) {
      if (progress.outcomes[position]) return;
      setProgress((before) => ({ ...before, outcomes: withOutcome(before.outcomes, position, answer.outcome) }));
      void save(position, answer);
    },
    /** Saves again every line that was not saved. */
    retry() {
      setUnsaved(new Map());
      for (const [position, answer] of unsaved) void save(position, answer);
    },
    /** Goes on to the next run, which begins once a line is saved in it; repeated lines stay as they are. */
    redo() {
      setXp(0);
      setProgress(({ run, completions, outcomes }) => ({
        run: run + 1,
        completions,
        outcomes: outcomes.map((outcome) => (outcome === "repeated" ? outcome : null)),
      }));
    },
  };
}
