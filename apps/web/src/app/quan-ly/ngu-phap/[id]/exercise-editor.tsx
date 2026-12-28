"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { EXERCISE_KIND_LABELS } from "@/app/ngu-phap/exercise-kinds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BANK_EXERCISES,
  RUN_EXERCISES,
  CHOICE_OPTIONS,
  EXERCISE_DIFFICULTIES,
  type GrammarChoiceInput,
  type GrammarCorrectionInput,
  type GrammarExercise,
  type GrammarExerciseDifficulty,
  type GrammarExerciseInput,
  type GrammarGapInput,
  type GrammarOrderInput,
  type GrammarRewriteInput,
} from "@flumii/core";
import { grammarPointLabel } from "../../grammar-point-options";
import { IconButton } from "../../luyen-nghe/icon-button";

/**
 * A Grammar Exercise being written; `key` keeps its row while others are
 * added or removed. A word order one keeps its pieces, and each right order, as one
 * line with the pieces split by "/".
 */
export type ExerciseRow = { key: number; difficulty: GrammarExerciseDifficulty } & (
  | (GrammarChoiceInput & { options: string[] })
  | (GrammarGapInput & { answers: string[] })
  | (GrammarCorrectionInput & { answers: string[] })
  | (GrammarRewriteInput & { answers: string[] })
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
  const shared = { prompt: "", explanation: "", difficulty: EXERCISE_DIFFICULTIES[0], key: nextKey++ };
  if (kind === "gap" || kind === "correction") return { ...shared, kind, answers: [""] };
  if (kind === "rewrite") return { ...shared, kind, instruction: "", answers: [""] };
  if (kind === "order") return { ...shared, kind, pieces: "", end: ".", orders: [""] };
  return { ...shared, kind, options: Array.from({ length: CHOICE_OPTIONS }, () => ""), answer: 0 };
}

/** A row for the saved `exercise`. */
export function exerciseRow(exercise: GrammarExercise): ExerciseRow {
  if (exercise.kind === "choice") return { ...exercise, options: [...exercise.options], key: nextKey++ };
  if (exercise.kind === "order") {
    return { ...exercise, pieces: joinPieces(exercise.pieces), orders: exercise.orders.map(joinPieces), key: nextKey++ };
  }
  return { ...exercise, answers: [...exercise.answers], key: nextKey++ };
}

/** What `row` saves, with the id of the saved exercise it is, if any. */
export function exerciseInput(row: ExerciseRow): GrammarExerciseInput {
  const { id, prompt, explanation, difficulty, point } = row;
  const shared = { id, prompt, explanation, difficulty, point };
  if (row.kind === "choice") return { ...shared, kind: row.kind, options: row.options, answer: row.answer };
  if (row.kind === "order") {
    return { ...shared, kind: row.kind, pieces: splitPieces(row.pieces), end: row.end, orders: row.orders.map(splitPieces) };
  }
  if (row.kind === "rewrite") return { ...shared, kind: row.kind, instruction: row.instruction, answers: row.answers };
  return { ...shared, kind: row.kind, answers: row.answers };
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

const KINDS = Object.keys(EXERCISE_KIND_LABELS) as ExerciseRow["kind"][];

const DIFFICULTY_LABELS: Record<GrammarExerciseDifficulty, string> = { 1: "1 – Dễ", 2: "2 – Vừa", 3: "3 – Khó" };

const DIFFICULTY_ITEMS = EXERCISE_DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] }));

/** What a filter is set to while it lets every exercise through. */
const ANY = "any";

type Item<Value> = { value: Value; label: string };

const DIFFICULTY_FILTER_ITEMS: Item<GrammarExerciseDifficulty | typeof ANY>[] = [
  { value: ANY, label: "Mọi độ khó" },
  ...DIFFICULTY_ITEMS,
];
const KIND_FILTER_ITEMS: Item<ExerciseRow["kind"] | typeof ANY>[] = [
  { value: ANY, label: "Mọi dạng" },
  ...KINDS.map((value) => ({ value, label: EXERCISE_KIND_LABELS[value] })),
];

const PROMPT_PLACEHOLDERS: Record<ExerciseRow["kind"], string> = {
  choice: "She ___ a teacher.",
  gap: "She ___ like coffee.",
  order: "Hôm qua tôi đã đi học.",
  correction: "She very tall.",
  rewrite: "Study hard or you will fail.",
};

const EXPLANATION_PLACEHOLDERS: Record<ExerciseRow["kind"], string> = {
  choice: "Chủ ngữ số ít nên dùng is.",
  gap: "Chủ ngữ số ít nên dùng doesn't.",
  order: "Trạng từ chỉ thời gian đứng đầu hoặc cuối câu.",
  correction: "Trước tính từ cần có to be.",
  rewrite: "Câu điều kiện loại 1: If + hiện tại đơn, will + động từ.",
};

/** What the prompt of each kind is called. */
const PROMPT_LABELS: Record<ExerciseRow["kind"], string> = {
  choice: "Đề",
  gap: "Đề",
  order: "Đề",
  correction: "Câu sai",
  rewrite: "Câu gốc",
};

/**
 * The Grammar Exercises of a lesson, each a prompt, its answer and why it
 * is right: four options with the right one picked; a gap with every
 * answer accepted in it; pieces to put in order, with every right
 * order; or a wrong sentence, or one to rewrite as told, with every right
 * one accepted. Each has a difficulty and one of the `points` the lesson teaches.
 * The list can be narrowed to one difficulty or kind. Saved with the rest
 * of the lesson.
 */
export function ExerciseEditor({
  rows,
  points,
  disabled,
  onChange,
}: {
  rows: ExerciseRow[];
  points: string[];
  disabled: boolean;
  onChange: (rows: ExerciseRow[]) => void;
}) {
  const [difficulty, setDifficulty] = useState<GrammarExerciseDifficulty | typeof ANY>(ANY);
  const [kind, setKind] = useState<ExerciseRow["kind"] | typeof ANY>(ANY);
  // Exercises written since the filters were set stay in view, even once they do not match.
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const keep = (key: number) => setKept((all) => new Set(all).add(key));
  const shown = rows
    .map((row, index) => ({ row, index }))
    .filter(
      ({ row }) =>
        kept.has(row.key) ||
        ((difficulty === ANY || row.difficulty === difficulty) && (kind === ANY || row.kind === kind)),
    );

  const change = (next: ExerciseRow) => {
    keep(next.key);
    onChange(rows.map((row) => (row.key === next.key ? next : row)));
  };
  const add = (newKind: ExerciseRow["kind"]) => {
    const row = emptyExerciseRow(newKind);
    keep(row.key);
    onChange([...rows, row]);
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
          Câu sửa lỗi: viết một câu sai và mọi câu đúng được chấp nhận; người học gõ lại cả câu, nên câu sai phải khác
          câu đúng ở điểm có chấm. Câu viết lại: viết câu gốc, yêu cầu đủ chặt để chỉ có vài cách viết đúng, ví dụ Bắt đầu
          bằng If, và mọi câu đúng được chấp nhận. Ở hai dạng này, câu đúng nên viết đầy đủ is, has, had,
          would: ghi She&apos;s thì She is và She has đều được tính đúng. Hai dạng này chỉ có từ lượt thứ hai của người học.
        </p>
      </div>
      {rows.length < BANK_EXERCISES && (
        <p className="text-sm text-muted-foreground">
          Bài mới có {rows.length}/{BANK_EXERCISES} câu. Mỗi lượt luyện tập rút {RUN_EXERCISES} câu, nên có đủ{" "}
          {BANK_EXERCISES} câu thì người học làm lại mới gặp nhiều câu mới.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Bài chưa có câu bài tập nào.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <ItemSelect
            label="Lọc theo độ khó"
            className="w-40"
            items={DIFFICULTY_FILTER_ITEMS}
            value={difficulty}
            onChange={(value) => {
              setDifficulty(value);
              setKept(new Set());
            }}
          />
          <ItemSelect
            label="Lọc theo dạng câu"
            className="w-52"
            items={KIND_FILTER_ITEMS}
            value={kind}
            onChange={(value) => {
              setKind(value);
              setKept(new Set());
            }}
          />
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {shown.length === 0 ? "Không có câu nào khớp." : `Hiện ${shown.length}/${rows.length} câu.`}
          </p>
        </div>
      )}
      <ol className="flex flex-col gap-3">
        {shown.map(({ row, index }) => {
          const id = `exercise-${row.key}`;
          return (
            <li key={row.key} className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm font-medium text-muted-foreground">
                  Câu {index + 1}: {EXERCISE_KIND_LABELS[row.kind]}
                </span>
                <IconButton
                  label={`Xoá câu bài tập ${index + 1}`}
                  hint="Xoá câu"
                  disabled={disabled}
                  onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
                >
                  <Trash2 />
                </IconButton>
              </div>
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`${id}-difficulty`}>Độ khó</Label>
                  <ItemSelect
                    id={`${id}-difficulty`}
                    className="w-full"
                    items={DIFFICULTY_ITEMS}
                    value={row.difficulty}
                    disabled={disabled}
                    onChange={(value) => change({ ...row, difficulty: value })}
                  />
                </div>
                <PointField
                  id={`${id}-point`}
                  value={row.point ?? points[0] ?? null}
                  points={points}
                  disabled={disabled}
                  onChange={(point) => change({ ...row, point })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-prompt`}>{PROMPT_LABELS[row.kind]}</Label>
                <Input
                  id={`${id}-prompt`}
                  value={row.prompt}
                  disabled={disabled}
                  placeholder={PROMPT_PLACEHOLDERS[row.kind]}
                  onChange={(event) => change({ ...row, prompt: event.target.value })}
                />
              </div>
              {row.kind === "choice" && <ChoiceOptions row={row} disabled={disabled} onChange={change} />}
              {row.kind === "gap" && (
                <AcceptedAnswers
                  legend="Đáp án được chấp nhận (đáp án đầu tiên hiện cho người học)"
                  noun="đáp án"
                  placeholders={["if", "whether"]}
                  answers={row.answers}
                  disabled={disabled}
                  onChange={(answers) => change({ ...row, answers })}
                />
              )}
              {row.kind === "rewrite" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`${id}-instruction`}>Yêu cầu</Label>
                  <Input
                    id={`${id}-instruction`}
                    value={row.instruction}
                    disabled={disabled}
                    placeholder="Bắt đầu bằng If."
                    onChange={(event) => change({ ...row, instruction: event.target.value })}
                  />
                </div>
              )}
              {(row.kind === "correction" || row.kind === "rewrite") && (
                <AcceptedAnswers
                  legend="Câu đúng được chấp nhận (câu đầu tiên hiện cho người học)"
                  noun="câu đúng"
                  placeholders={[row.kind === "rewrite" ? "If you don't study hard, you will fail." : "She is very tall."]}
                  answers={row.answers}
                  disabled={disabled}
                  onChange={(answers) => change({ ...row, answers })}
                />
              )}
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
          onClick={() => add("choice")}
        >
          <Plus />
          Thêm câu trắc nghiệm
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => add("gap")}>
          <Plus />
          Thêm câu điền
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => add("order")}
        >
          <Plus />
          Thêm câu sắp xếp
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => add("correction")}>
          <Plus />
          Thêm câu sửa lỗi
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => add("rewrite")}>
          <Plus />
          Thêm câu viết lại
        </Button>
      </div>
    </section>
  );
}

/** One of `items` to pick, named by `label` when no Label has its `id`. */
function ItemSelect<Value extends string | number>({
  id,
  label,
  className,
  items,
  value,
  disabled,
  onChange,
}: {
  id?: string;
  label?: string;
  className: string;
  items: Item<Value>[];
  value: Value;
  disabled?: boolean;
  onChange: (value: Value) => void;
}) {
  return (
    <Select<Value> items={items} value={value} disabled={disabled} onValueChange={(next) => next !== null && onChange(next)}>
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Which of the `points` the lesson teaches an exercise is about. One taken off the lesson still shows, as wrong. */
function PointField({
  id,
  value,
  points,
  disabled,
  onChange,
}: {
  id: string;
  value: string | null;
  points: string[];
  disabled: boolean;
  onChange: (point: string) => void;
}) {
  const untaught = value !== null && !points.includes(value);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>Điểm ngữ pháp</Label>
      <Select value={value} disabled={disabled || points.length === 0} onValueChange={(point) => point && onChange(point)}>
        <SelectTrigger
          id={id}
          className="w-full"
          aria-invalid={untaught || undefined}
          aria-describedby={untaught ? `${id}-untaught` : undefined}
        >
          <SelectValue>
            {(point: string | null) => (point === null ? "Chọn điểm bài dạy ở đầu trang trước" : grammarPointLabel(point))}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {points.map((point) => (
            <SelectItem key={point} value={point}>
              {grammarPointLabel(point)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {untaught && (
        <p id={`${id}-untaught`} className="text-sm text-destructive">
          Bài không còn dạy điểm này. Chọn điểm khác, hoặc thêm lại điểm này vào bài.
        </p>
      )}
    </div>
  );
}

type ChoiceRow = Extract<ExerciseRow, { kind: "choice" }>;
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

/** Every answer accepted to an exercise a Learner types, each called `noun`, the first shown to them as the answer. */
function AcceptedAnswers({
  legend,
  noun,
  placeholders,
  answers,
  disabled,
  onChange,
}: {
  legend: string;
  noun: string;
  /** What the first fields show while empty, one each. */
  placeholders: string[];
  answers: string[];
  disabled: boolean;
  onChange: (answers: string[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <ul className="flex flex-col gap-2">
        {answers.map((answer, i) => (
          <li key={i} className="flex items-center gap-2">
            <Input
              aria-label={`${noun[0].toLocaleUpperCase("vi")}${noun.slice(1)} ${i + 1}`}
              value={answer}
              disabled={disabled}
              placeholder={placeholders[i]}
              onChange={(event) => onChange(answers.map((other, j) => (j === i ? event.target.value : other)))}
            />
            <IconButton
              label={`Xoá ${noun} ${i + 1}`}
              hint={`Xoá ${noun}`}
              disabled={disabled || answers.length === 1}
              onClick={() => onChange(answers.filter((_, j) => j !== i))}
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
        onClick={() => onChange([...answers, ""])}
      >
        <Plus />
        Thêm {noun}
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
