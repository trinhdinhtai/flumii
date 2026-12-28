"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  CHOICE_OPTIONS,
  type GrammarChoiceInput,
  type GrammarExerciseInput,
  type GrammarGapInput,
  type GrammarOrderInput,
} from "@flumii/core";
import { IconButton } from "../../luyen-nghe/icon-button";

/**
 * A Grammar Exercise being written; `key` keeps its row while exercises
 * move. A word order one keeps its pieces, and each right order, as one
 * line with the pieces split by "/".
 */
export type ExerciseRow = { key: number } & (
  | (GrammarChoiceInput & { options: string[] })
  | (GrammarGapInput & { answers: string[] })
  | (Omit<GrammarOrderInput, "pieces" | "orders"> & { pieces: string; orders: string[] })
);

/** What splits the pieces of a word order exercise written on one line. */
const PIECE_SPLIT = "/";

/** The pieces written on `line`, split at each "/". */
function splitPieces(line: string): string[] {
  return line.split(PIECE_SPLIT);
}

/** `pieces` written on one line, as splitPieces reads them. */
function joinPieces(pieces: readonly string[]): string {
  return pieces.join(` ${PIECE_SPLIT} `);
}

let nextKey = 0;

/** A new empty row of `kind`. */
function emptyExerciseRow(kind: ExerciseRow["kind"]): ExerciseRow {
  if (kind === "gap") return { kind, prompt: "", answers: [""], explanation: "", key: nextKey++ };
  if (kind === "order") return { kind, prompt: "", pieces: "", end: ".", orders: [""], explanation: "", key: nextKey++ };
  return {
    kind,
    prompt: "",
    options: Array.from({ length: CHOICE_OPTIONS }, () => ""),
    answer: 0,
    explanation: "",
    key: nextKey++,
  };
}

/** A row for the saved `exercise`. */
export function exerciseRow(exercise: GrammarExerciseInput): ExerciseRow {
  if (exercise.kind === "choice") return { ...exercise, options: [...exercise.options], key: nextKey++ };
  if (exercise.kind === "order") {
    return { ...exercise, pieces: joinPieces(exercise.pieces), orders: exercise.orders.map(joinPieces), key: nextKey++ };
  }
  return { ...exercise, answers: [...exercise.answers], key: nextKey++ };
}

/** What `row` saves, with the id of the saved exercise it is, if any. */
export function exerciseInput(row: ExerciseRow): GrammarExerciseInput {
  if (row.kind === "choice") {
    const { id, kind, prompt, options, answer, explanation } = row;
    return { id, kind, prompt, options, answer, explanation };
  }
  if (row.kind === "order") {
    const { id, kind, prompt, pieces, end, orders, explanation } = row;
    return { id, kind, prompt, pieces: splitPieces(pieces), end, orders: orders.map(splitPieces), explanation };
  }
  const { id, kind, prompt, answers, explanation } = row;
  return { id, kind, prompt, answers, explanation };
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

const KIND_LABELS: Record<ExerciseRow["kind"], string> = {
  choice: "Trắc nghiệm",
  gap: "Điền vào chỗ trống",
  order: "Sắp xếp từ thành câu",
};

const PROMPT_PLACEHOLDERS: Record<ExerciseRow["kind"], string> = {
  choice: "She ___ a teacher.",
  gap: "She ___ like coffee.",
  order: "Hôm qua tôi đã đi học.",
};

const EXPLANATION_PLACEHOLDERS: Record<ExerciseRow["kind"], string> = {
  choice: "Chủ ngữ số ít nên dùng is.",
  gap: "Chủ ngữ số ít nên dùng doesn't.",
  order: "Trạng từ chỉ thời gian đứng đầu hoặc cuối câu.",
};

/**
 * The Grammar Exercises of a lesson, each a prompt, its answer and why it
 * is right: four options with the right one picked; a gap with every
 * answer accepted in it; or pieces to put in order, with every right
 * order. Saved with the rest of the lesson.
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
  const change = (next: ExerciseRow) => onChange(rows.map((row) => (row.key === next.key ? next : row)));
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
          thứ tự xáo trộn. Câu điền: viết đề có đúng một chỗ trống ___ và mọi đáp án được chấp nhận, ví dụ
          if và whether. Chỉ cần ghi don&apos;t hoặc do not: khi chấm, dạng viết tắt và dạng đầy đủ là một. Khi chấm
          cũng không tính chữ hoa, dấu phẩy, khoảng trắng thừa và dấu câu cuối câu. Gợi ý viết trong ngoặc đơn, ví dụ
          (be, phủ định), không tính vào câu. Câu sắp xếp: viết
          đề (thường là nghĩa tiếng Việt), các mảnh từ cách nhau bằng /, dấu câu cuối câu và mọi thứ tự đúng, mỗi
          thứ tự dùng đúng đủ các mảnh. Người học thấy các mảnh theo thứ tự xáo trộn; khi chấm không tính chữ hoa và dấu phẩy.
        </p>
      </div>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Bài chưa có câu bài tập nào.</p>}
      <ol className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const id = `exercise-${row.key}`;
          return (
            <li key={row.key} className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm font-medium text-muted-foreground">
                  Câu {index + 1}: {KIND_LABELS[row.kind]}
                </span>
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
                  placeholder={PROMPT_PLACEHOLDERS[row.kind]}
                  onChange={(event) => change({ ...row, prompt: event.target.value })}
                />
              </div>
              {row.kind === "choice" && <ChoiceOptions row={row} disabled={disabled} onChange={change} />}
              {row.kind === "gap" && <GapAnswers row={row} disabled={disabled} onChange={change} />}
              {row.kind === "order" && <OrderPieces id={id} row={row} disabled={disabled} onChange={change} />}
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-explanation`}>Lời giải thích</Label>
                <Input
                  id={`${id}-explanation`}
                  value={row.explanation}
                  disabled={disabled}
                  placeholder={EXPLANATION_PLACEHOLDERS[row.kind]}
                  onChange={(event) => change({ ...row, explanation: event.target.value })}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange([...rows, emptyExerciseRow("choice")])}
        >
          <Plus />
          Thêm câu trắc nghiệm
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange([...rows, emptyExerciseRow("gap")])}>
          <Plus />
          Thêm câu điền
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange([...rows, emptyExerciseRow("order")])}
        >
          <Plus />
          Thêm câu sắp xếp
        </Button>
      </div>
    </section>
  );
}

type ChoiceRow = Extract<ExerciseRow, { kind: "choice" }>;
type GapRow = Extract<ExerciseRow, { kind: "gap" }>;
type OrderRow = Extract<ExerciseRow, { kind: "order" }>;

/** The four options of a multiple choice exercise, with the right one picked. */
function ChoiceOptions({
  row,
  disabled,
  onChange,
}: {
  row: ChoiceRow;
  disabled: boolean;
  onChange: (row: ChoiceRow) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Lựa chọn (chọn đáp án đúng)</legend>
      <RadioGroup
        value={String(row.answer)}
        disabled={disabled}
        onValueChange={(value) => onChange({ ...row, answer: Number(value) })}
        className="grid gap-2 sm:grid-cols-2"
      >
        {row.options.map((option, i) => (
          <div key={i} className="flex items-center gap-3">
            <RadioGroupItem value={String(i)} aria-label={`Lựa chọn ${OPTION_LETTERS[i]} là đáp án đúng`} />
            <Input
              aria-label={`Lựa chọn ${OPTION_LETTERS[i]}`}
              value={option}
              disabled={disabled}
              onChange={(event) =>
                onChange({ ...row, options: row.options.map((other, j) => (j === i ? event.target.value : other)) })
              }
            />
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

/** Every answer accepted in a gap, the first shown to Learners as the answer. */
function GapAnswers({
  row,
  disabled,
  onChange,
}: {
  row: GapRow;
  disabled: boolean;
  onChange: (row: GapRow) => void;
}) {
  const setAnswers = (answers: string[]) => onChange({ ...row, answers });
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Đáp án được chấp nhận (đáp án đầu tiên hiện cho người học)</legend>
      <ul className="flex flex-col gap-2">
        {row.answers.map((answer, i) => (
          <li key={i} className="flex items-center gap-2">
            <Input
              aria-label={`Đáp án ${i + 1}`}
              value={answer}
              disabled={disabled}
              placeholder={i === 0 ? "if" : "whether"}
              onChange={(event) => setAnswers(row.answers.map((other, j) => (j === i ? event.target.value : other)))}
            />
            <IconButton
              label={`Xoá đáp án ${i + 1}`}
              hint="Xoá đáp án"
              disabled={disabled || row.answers.length === 1}
              onClick={() => setAnswers(row.answers.filter((_, j) => j !== i))}
            >
              <X />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        disabled={disabled}
        onClick={() => setAnswers([...row.answers, ""])}
      >
        <Plus />
        Thêm đáp án
      </Button>
    </fieldset>
  );
}

/** The pieces of a word order exercise, the punctuation ending its sentence and every right order of the pieces. */
function OrderPieces({
  id,
  row,
  disabled,
  onChange,
}: {
  id: string;
  row: OrderRow;
  disabled: boolean;
  onChange: (row: OrderRow) => void;
}) {
  const setOrders = (orders: string[]) => onChange({ ...row, orders });
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-pieces`}>Các mảnh từ (cách nhau bằng /)</Label>
          <Input
            id={`${id}-pieces`}
            value={row.pieces}
            disabled={disabled}
            placeholder="I / went / to school / yesterday"
            onChange={(event) => onChange({ ...row, pieces: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-end`}>Dấu câu cuối câu</Label>
          <Input
            id={`${id}-end`}
            value={row.end}
            disabled={disabled}
            placeholder="."
            onChange={(event) => onChange({ ...row, end: event.target.value })}
          />
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          Thứ tự đúng (thứ tự đầu tiên hiện cho người học, các mảnh cách nhau bằng /)
        </legend>
        <ul className="flex flex-col gap-2">
          {row.orders.map((order, i) => (
            <li key={i} className="flex items-center gap-2">
              <Input
                aria-label={`Thứ tự đúng ${i + 1}`}
                value={order}
                disabled={disabled}
                placeholder={i === 0 ? "Yesterday / I / went / to school" : "I / went / to school / yesterday"}
                onChange={(event) => setOrders(row.orders.map((other, j) => (j === i ? event.target.value : other)))}
              />
              <IconButton
                label={`Xoá thứ tự đúng ${i + 1}`}
                hint="Xoá thứ tự"
                disabled={disabled || row.orders.length === 1}
                onClick={() => setOrders(row.orders.filter((_, j) => j !== i))}
              >
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={disabled}
          onClick={() => setOrders([...row.orders, ""])}
        >
          <Plus />
          Thêm thứ tự đúng
        </Button>
      </fieldset>
    </div>
  );
}
