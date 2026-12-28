"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { exercisesCancellingRuns, type GrammarExample, type GrammarLesson, type GrammarLevel } from "@flumii/core";
import { IconButton } from "../../luyen-nghe/icon-button";
import { LineAudio } from "../../luyen-nghe/[bo]/[bai]/lesson-publishing";
import { saveGrammarLessonAction, type SaveState } from "../actions";
import { GrammarLevelField } from "../grammar-level-field";
import { BoldPreview } from "./bold-preview";
import { GrammarPointsField } from "./grammar-points-field";
import { ExerciseEditor, exerciseInput, exerciseRow, type ExerciseRow } from "./exercise-editor";

/** An example being written; `key` keeps its row while examples move. */
type Row = Pick<GrammarExample, "english" | "vietnamese"> &
  Partial<Pick<GrammarExample, "audioUk" | "audioUs">> & { key: number };

let nextKey = 0;

/**
 * Everything of a Grammar Lesson, saved with one button: its title,
 * level, Grammar Points, explanation, examples and exercises. An example's audio
 * shows until its words change; saving a draft then drops it, while saving
 * a lesson Learners can see makes it anew. Before a save that would cancel
 * some of the Learners' Grammar Runs under way, the Operator is asked to
 * confirm.
 */
export function GrammarLessonEditor({ lesson }: { lesson: GrammarLesson }) {
  const [title, setTitle] = useState(lesson.title);
  const [level, setLevel] = useState<GrammarLevel>(lesson.level);
  const [points, setPoints] = useState(lesson.points);
  const [explanation, setExplanation] = useState(lesson.explanation);
  const [rows, setRows] = useState<Row[]>(() => lesson.examples.map((e) => ({ ...e, key: nextKey++ })));
  const [exercises, setExercises] = useState<ExerciseRow[]>(() => lesson.exercises.map(exerciseRow));
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<SaveState>({ error: null });
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const live = lesson.state !== "draft";

  // What was saved changes after saving and once audio is made: show it,
  // unless the Operator is still writing. Then it shows once they save, so
  // that a new exercise has its id before it is saved again.
  const saved = JSON.stringify(lesson);
  const [shown, setShown] = useState(saved);
  if (saved !== shown && !dirty) {
    setShown(saved);
    setTitle(lesson.title);
    setLevel(lesson.level);
    setPoints(lesson.points);
    setExplanation(lesson.explanation);
    setRows(lesson.examples.map((e) => ({ ...e, key: nextKey++ })));
    setExercises(lesson.exercises.map(exerciseRow));
  }

  const change = () => {
    setDirty(true);
    setState({ error: null });
  };
  const changeRow = (key: number, patch: Partial<Row>) => {
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    change();
  };
  const move = (from: number, to: number) => {
    setRows((all) => {
      const next = [...all];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
    change();
  };

  const lessonInput = () => ({
    title,
    level,
    points,
    explanation,
    examples: rows.map(({ english, vietnamese }) => ({ english, vietnamese })),
    exercises: exercises.map(exerciseInput),
  });
  const saveNow = () =>
    startTransition(async () => {
      const next = await saveGrammarLessonAction(lesson.id, lessonInput());
      setState(next);
      if (next.saved) setDirty(false);
    });
  const save = () => {
    if (live && exercisesCancellingRuns(lesson.exercises, lessonInput().exercises).length > 0) setConfirming(true);
    else saveNow();
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <div className="flex flex-col gap-2">
            <Label htmlFor="grammar-title">Tên bài</Label>
            <Input
              id="grammar-title"
              required
              maxLength={120}
              value={title}
              disabled={pending}
              onChange={(event) => {
                setTitle(event.target.value);
                change();
              }}
            />
          </div>
          <GrammarLevelField
            id="grammar-level"
            value={level}
            disabled={pending}
            onChange={(next) => {
              setLevel(next);
              change();
            }}
          />
        </div>

        <GrammarPointsField
          id="grammar-points"
          value={points}
          disabled={pending}
          onChange={(next) => {
            setPoints(next);
            change();
          }}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor="grammar-explanation">Giải thích</Label>
          <Textarea
            id="grammar-explanation"
            rows={8}
            value={explanation}
            disabled={pending}
            placeholder="Giải thích bằng tiếng Việt. Để một dòng trống giữa hai đoạn; viết **chữ** để tô đậm. Dòng ## mở một phần mới, dòng - thành danh sách (I → am thành bảng), dòng > thành mẫu câu, dòng ✗ câu sai → câu đúng thành lỗi hay mắc, dòng viết liền ngay dưới nó là lý do."
            onChange={(event) => {
              setExplanation(event.target.value);
              change();
            }}
          />
        </div>
      </div>

      <section aria-labelledby="cau-vi-du" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="cau-vi-du" className="text-lg font-semibold tracking-tight">
            Câu ví dụ
          </h2>
          <p className="text-sm text-muted-foreground">
            Đặt phần ngữ pháp cần tô đậm giữa hai dấu **, ví dụ: She **is reading** a book.
          </p>
        </div>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Bài chưa có câu ví dụ nào.</p>}
        <ol className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <li key={row.key} className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm font-medium text-muted-foreground">Câu {index + 1}</span>
                <IconButton
                  label={`Đưa câu ${index + 1} lên`}
                  hint="Đưa lên"
                  disabled={pending || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp />
                </IconButton>
                <IconButton
                  label={`Đưa câu ${index + 1} xuống`}
                  hint="Đưa xuống"
                  disabled={pending || index === rows.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown />
                </IconButton>
                <IconButton
                  label={`Xoá câu ${index + 1}`}
                  hint="Xoá câu"
                  disabled={pending}
                  onClick={() => {
                    setRows((all) => all.filter((other) => other.key !== row.key));
                    change();
                  }}
                >
                  <Trash2 />
                </IconButton>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`example-${row.key}-english`}>Tiếng Anh</Label>
                  <Input
                    id={`example-${row.key}-english`}
                    value={row.english}
                    disabled={pending}
                    onChange={(event) =>
                      // New words need new audio, made once they are saved.
                      changeRow(row.key, { english: event.target.value, audioUk: null, audioUs: null })
                    }
                  />
                  <BoldPreview english={row.english} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`example-${row.key}-vietnamese`}>Bản dịch</Label>
                  <Input
                    id={`example-${row.key}-vietnamese`}
                    value={row.vietnamese}
                    disabled={pending}
                    onChange={(event) => changeRow(row.key, { vietnamese: event.target.value })}
                  />
                </div>
              </div>
              <LineAudio line={{ position: index, audioUk: row.audioUk ?? null, audioUs: row.audioUs ?? null }} />
            </li>
          ))}
        </ol>
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={pending}
          onClick={() => {
            setRows((all) => [...all, { english: "", vietnamese: "", key: nextKey++ }]);
            change();
          }}
        >
          <Plus />
          Thêm câu ví dụ
        </Button>
      </section>

      <ExerciseEditor
        rows={exercises}
        points={points}
        disabled={pending}
        onChange={(next) => {
          setExercises(next);
          change();
        }}
      />

      {live && (
        <p className="text-sm text-muted-foreground">
          Bài này đã đăng nên phải luôn đủ nội dung, kể cả khi đang ẩn. Thêm câu bài tập, đổi độ khó hay điểm ngữ
          pháp, sửa đề, lời giải thích hay lựa chọn sai, thêm đáp án được chấp nhận hay thứ tự đúng thì lượt dở của
          người học vẫn giữ; câu mới chỉ có trong lượt bắt đầu sau đó. Xoá một câu, đổi hay bỏ đáp án đúng, thứ tự
          đúng hoặc mảnh từ của câu thì chỉ các lượt dở có câu đó bị huỷ; lượt đã xong vẫn giữ điểm và lá. Câu ví dụ
          mới được tạo audio ngay khi lưu.
        </p>
      )}

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex md:bottom-0 flex-wrap items-center gap-3 border-t bg-background py-3">
        <Button type="submit" disabled={!dirty || pending}>
          <Save />
          {pending ? "Đang lưu…" : "Lưu bài"}
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : dirty ? (
            <span className="text-muted-foreground">Có thay đổi chưa lưu.</span>
          ) : (
            state.saved && <span className="text-muted-foreground">Đã lưu.</span>
          )}
        </p>
      </div>
      <ResponsiveDialog alert open={confirming} onOpenChange={setConfirming}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Huỷ các lượt dở có câu bị đổi?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Thay đổi này xoá câu bài tập, hoặc đổi hay bỏ đáp án đúng, thứ tự đúng hoặc mảnh từ của câu. Người học đang
              làm dở một lượt có câu đó sẽ phải làm lại từ đầu. Các lượt dở khác vẫn giữ, lượt đã xong vẫn giữ điểm và lá.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Quay lại sửa</ResponsiveDialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirming(false);
                saveNow();
              }}
            >
              Vẫn lưu
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </form>
  );
}
