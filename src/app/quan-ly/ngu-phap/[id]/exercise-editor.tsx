"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CHOICE_OPTIONS, type GrammarExerciseInput } from "@/core";
import { IconButton } from "../../luyen-chinh-ta/icon-button";

/** A multiple choice Grammar Exercise being written; `key` keeps its row while exercises move. */
export type ExerciseRow = GrammarExerciseInput & { options: string[]; key: number };

let nextKey = 0;

export function exerciseRow(exercise?: GrammarExerciseInput): ExerciseRow {
  return {
    kind: "choice",
    prompt: exercise?.prompt ?? "",
    options: exercise ? [...exercise.options] : Array.from({ length: CHOICE_OPTIONS }, () => ""),
    answer: exercise?.answer ?? 0,
    explanation: exercise?.explanation ?? "",
    key: nextKey++,
  };
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

/**
 * The Grammar Exercises of a draft, each a prompt, four options with the
 * right one picked, and why it is right. Saved with the rest of the lesson.
 */
export function ExerciseEditor({
  rows,
  disabled,
  onChange,
}: {
  rows: ExerciseRow[];
  disabled: boolean;
  onChange: (rows: ExerciseRow[]) => void;
}) {
  const change = (key: number, patch: Partial<ExerciseRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const move = (from: number, to: number) => {
    const next = [...rows];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    onChange(next);
  };

  return (
    <section aria-labelledby="cau-bai-tap" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="cau-bai-tap" className="text-lg font-semibold tracking-tight">
          Câu bài tập
        </h2>
        <p className="text-sm text-muted-foreground">
          Câu trắc nghiệm: viết đề, bốn lựa chọn khác nhau và chọn đúng một đáp án. Người học thấy các lựa chọn theo
          thứ tự xáo trộn.
        </p>
      </div>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Bài chưa có câu bài tập nào.</p>}
      <ol className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const id = `exercise-${row.key}`;
          return (
            <li key={row.key} className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm font-medium text-muted-foreground">Câu {index + 1} · Trắc nghiệm</span>
                <IconButton
                  label={`Đưa câu bài tập ${index + 1} lên`}
                  hint="Đưa lên"
                  disabled={disabled || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp />
                </IconButton>
                <IconButton
                  label={`Đưa câu bài tập ${index + 1} xuống`}
                  hint="Đưa xuống"
                  disabled={disabled || index === rows.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown />
                </IconButton>
                <IconButton
                  label={`Xoá câu bài tập ${index + 1}`}
                  hint="Xoá câu"
                  disabled={disabled}
                  onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
                >
                  <Trash2 />
                </IconButton>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-prompt`}>Đề</Label>
                <Input
                  id={`${id}-prompt`}
                  value={row.prompt}
                  disabled={disabled}
                  placeholder="She ___ a teacher."
                  onChange={(event) => change(row.key, { prompt: event.target.value })}
                />
              </div>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">Lựa chọn (chọn đáp án đúng)</legend>
                <RadioGroup
                  value={String(row.answer)}
                  disabled={disabled}
                  onValueChange={(value) => change(row.key, { answer: Number(value) })}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {row.options.map((option, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <RadioGroupItem
                        value={String(i)}
                        aria-label={`Lựa chọn ${OPTION_LETTERS[i]} là đáp án đúng`}
                      />
                      <Input
                        aria-label={`Lựa chọn ${OPTION_LETTERS[i]}`}
                        value={option}
                        disabled={disabled}
                        onChange={(event) =>
                          change(row.key, {
                            options: row.options.map((other, j) => (j === i ? event.target.value : other)),
                          })
                        }
                      />
                    </div>
                  ))}
                </RadioGroup>
              </fieldset>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-explanation`}>Lời giải thích</Label>
                <Input
                  id={`${id}-explanation`}
                  value={row.explanation}
                  disabled={disabled}
                  placeholder="Chủ ngữ số ít nên dùng is."
                  onChange={(event) => change(row.key, { explanation: event.target.value })}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={disabled}
        onClick={() => onChange([...rows, exerciseRow()])}
      >
        <Plus />
        Thêm câu trắc nghiệm
      </Button>
    </section>
  );
}
