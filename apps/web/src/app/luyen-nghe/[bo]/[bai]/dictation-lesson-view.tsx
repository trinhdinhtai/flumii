"use client";

import { useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { playFeedback } from "@/components/feedback-sound";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { DictationLineState, OpenedDictationLesson } from "@flumii/core";
import { DictationResult } from "./dictation-result";
import { DictationView } from "./dictation-view";
import { useLineNotes } from "./line-note";
import { useDictationRun, withOutcome } from "./use-dictation-run";

/** What the Learner is at: the run's lines, its result, or again the lines they saw the answer of. */
type Stage = "lines" | "just-done" | "result" | "seen-lines";

/**
 * A Dictation Lesson as the Learner left it: at the first line not done, or
 * at the result once there is none. From the result they go on to the next
 * lesson, redo this one as a new Dictation Run, or redo only the lines whose
 * answer they saw, which saves nothing.
 */
export function DictationLessonView({ lesson }: { lesson: OpenedDictationLesson }) {
  const run = useDictationRun(lesson.id, lesson.progress);
  const lineNotes = useLineNotes(lesson.id, lesson.lines);
  const [stage, setStage] = useState<Stage>(run.complete ? "result" : "lines");

  const notice = run.problem && (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertDescription>{run.problem.message}</AlertDescription>
      <AlertAction className="top-1/2 -translate-y-1/2">
        {run.problem.canRetry ? (
          <Button variant="outline" size="sm" onClick={run.retry}>
            Thử lại
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            Tải lại
          </Button>
        )}
      </AlertAction>
    </Alert>
  );

  if (stage === "lines") {
    return (
      <DictationView
        lesson={lesson}
        lines={lesson.lines}
        // A song goes by its artist, on the line under its title.
        modeName={lesson.song?.artist ?? lesson.collection.name}
        exitNote="Các câu đã xong được lưu lại, lần sau bạn làm tiếp từ câu chưa làm."
        outcomes={run.outcomes}
        notice={notice}
        finishLabel="Xem kết quả"
        notes={lineNotes.notes}
        onSaveNote={lineNotes.save}
        onAnswer={run.record}
        onFinish={() => {
          playFeedback("done");
          setStage("just-done");
        }}
      />
    );
  }
  if (stage === "seen-lines") {
    return (
      <SeenLines
        lesson={lesson}
        lines={lesson.lines.filter((_, i) => run.outcomes[i] === "answer-seen")}
        lineNotes={lineNotes}
        notice={notice}
        onFinish={() => setStage("result")}
      />
    );
  }
  return (
    <DictationResult
      lesson={lesson}
      outcomes={run.outcomes}
      completions={run.completions}
      xp={run.xp}
      celebrate={stage === "just-done"}
      settled={run.settled}
      notice={notice}
      onRedo={() => {
        run.redo();
        setStage("lines");
      }}
      onRedoSeen={() => setStage("seen-lines")}
    />
  );
}

/** Lines done again for practice: how they go this time is not saved. */
function SeenLines({
  lesson,
  lines,
  lineNotes,
  notice,
  onFinish,
}: {
  lesson: OpenedDictationLesson;
  lines: OpenedDictationLesson["lines"];
  lineNotes: ReturnType<typeof useLineNotes>;
  notice: ReactNode;
  onFinish: () => void;
}) {
  const [outcomes, setOutcomes] = useState<DictationLineState[]>(() => lines.map(() => null));
  return (
    <DictationView
      lesson={lesson}
      lines={lines}
      modeName="Làm lại câu đã xem đáp án"
      exitNote="Lần làm lại này không được lưu, kết quả của bài vẫn giữ nguyên."
      outcomes={outcomes}
      notice={notice}
      finishLabel="Về kết quả"
      notes={lineNotes.notes}
      onSaveNote={lineNotes.save}
      onAnswer={(index, { outcome }) => setOutcomes((before) => withOutcome(before, index, outcome))}
      onFinish={onFinish}
    />
  );
}
