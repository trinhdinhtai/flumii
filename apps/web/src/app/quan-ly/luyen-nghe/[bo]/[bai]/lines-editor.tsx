"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DictationLine, DictationVoice, GrammarHighlight } from "@flumii/core";
import { moveLineAction, removeLineAction, saveLineAction, saveSongLineAction } from "../../actions";
import {
  formatAcceptedSpellings,
  parseAcceptedSpellings,
  VOICE_ITEMS,
} from "../../labels";
import { grammarPointLabel } from "../../../grammar-point-options";
import { IconButton } from "../../icon-button";
import { Field } from "./field";
import { GrammarEditor } from "./grammar-editor";
import { LineAudio } from "./lesson-publishing";

/**
 * Every line of a Dictation Lesson, each editable. A draft also has a
 * form for one more and lets lines be moved and removed; a published or
 * hidden lesson keeps its lines where they are. The lines of a Song
 * Lesson come from its lyrics: they have no speaker, voice or audio, and
 * none is added here, nor do they have Grammar Highlights.
 */
export function LinesEditor({
  lessonId,
  lines,
  locked = false,
  song = false,
}: {
  lessonId: string;
  lines: DictationLine[];
  /** True for a published or hidden lesson: its lines stay as many and in the order they are. */
  locked?: boolean;
  /** True for a Song Lesson. */
  song?: boolean;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">
        {song ? "Các dòng lời" : "Các câu"} ({lines.length})
      </h2>
      {song ? (
        lines.length === 0 && <p className="text-muted-foreground">Bài hát chưa có dòng lời nào.</p>
      ) : locked ? (
        <p className="text-sm text-muted-foreground">
          Bài đã đăng (kể cả khi đang ẩn) nên chỉ sửa được chữ của từng câu, không thêm, xoá hay đổi thứ tự câu. Đổi câu tiếng
          Anh hoặc giọng thì audio mới được tạo trước, xong mới lưu. Sửa ngữ pháp thì audio giữ nguyên.
        </p>
      ) : (
        lines.length === 0 && (
          <p className="text-muted-foreground">Bài chưa có câu nào. Thêm câu đầu tiên ở dưới.</p>
        )
      )}
      <ol className="flex flex-col gap-4">
        {lines.map((line) => (
          <li key={line.id} className={CARD}>
            <LineEditor lessonId={lessonId} line={line} count={lines.length} locked={locked} song={song} />
          </li>
        ))}
      </ol>
      {!locked && !song && (
        <div className={CARD}>
          <LineForm key={lines.length} lessonId={lessonId} count={lines.length} locked={false} song={false} />
        </div>
      )}
    </section>
  );
}

const CARD = "flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10";

/** A saved line: its words, then, but for a line of a song, its Grammar Highlights. */
function LineEditor({
  line,
  ...rest
}: {
  lessonId: string;
  line: DictationLine;
  count: number;
  locked: boolean;
  song: boolean;
}) {
  /** The Grammar Highlights the last save of the line's words deleted, until each is written again. */
  const [dropped, setDropped] = useState<GrammarHighlight[]>([]);
  // The form starts afresh from the line as saved, but keeps what is being
  // written in it when only the Grammar Highlights were saved.
  const formKey = JSON.stringify({ ...line, grammarHighlights: undefined });
  const writtenAgain = (saved: GrammarHighlight[]) =>
    setDropped(dropped.filter(({ point }) => !saved.some((highlight) => highlight.point === point)));
  return (
    <>
      <LineForm key={formKey} line={line} {...rest} onSaved={setDropped} />
      {!rest.song && (
        <div className="flex flex-col gap-4 border-t pt-4">
          {dropped.length > 0 && <DroppedHighlights dropped={dropped} />}
          <GrammarEditor lessonId={rest.lessonId} line={line} onSaved={writtenAgain} />
        </div>
      )}
    </>
  );
}

/** Tells the Operator which Grammar Highlights new English deleted, with their words, to write again if need be. */
function DroppedHighlights({ dropped }: { dropped: GrammarHighlight[] }) {
  return (
    <Alert>
      <AlertTitle>Đã xoá {dropped.length} mục ngữ pháp vì câu mới không còn đoạn chữ của mục</AlertTitle>
      <AlertDescription>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {dropped.map(({ point, phrases, explanation }, i) => (
            <li key={i}>
              <span className="font-medium text-foreground">{grammarPointLabel(point)}</span>, đoạn chữ{" "}
              <span lang="en">“{phrases.join(" … ")}”</span>: {explanation}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function LineForm({
  lessonId,
  line,
  count,
  locked,
  song,
  onSaved,
}: {
  lessonId: string;
  /** The line to edit; none for a new line. */
  line?: DictationLine;
  count: number;
  /** Whether the line stays where it is, as in a published or hidden lesson. */
  locked: boolean;
  /** Whether the line is a line of a song, with no speaker, voice or audio. */
  song: boolean;
  /** Told which Grammar Highlights a save deleted. */
  onSaved?: (dropped: GrammarHighlight[]) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const position = line?.position ?? null;
  const id = `line-${position ?? "new"}`;
  const noun = song ? "dòng" : "câu";

  function save(formData: FormData) {
    const text = (name: string) => String(formData.get(name) ?? "");
    const spellings = parseAcceptedSpellings(text("acceptedSpellings"));
    if (spellings.errors.length > 0) {
      setErrors(spellings.errors);
      return;
    }
    startTransition(async () => {
      const words = {
        english: text("english"),
        vietnamese: text("vietnamese"),
        acceptedSpellings: spellings.spellings,
      };
      const result =
        song && position !== null
          ? await saveSongLineAction(lessonId, position, words)
          : await saveLineAction(lessonId, position, {
              speaker: text("speaker"),
              voice: text("voice") as DictationVoice,
              ...words,
            });
      setErrors(result.errors);
      if (result.errors.length === 0) {
        setDirty(false);
        onSaved?.(result.dropped ?? []);
        if (position === null) formRef.current?.reset();
      }
    });
  }

  const busy = (action: () => Promise<void>) => () => startTransition(action);

  return (
    <form
      ref={formRef}
      // Not `action`: React would clear the fields after a save that failed.
      onSubmit={(event) => {
        event.preventDefault();
        save(new FormData(event.currentTarget));
      }}
      onChange={() => setDirty(true)}
      aria-label={position === null ? "Câu mới" : `${song ? "Dòng" : "Câu"} ${position + 1}`}
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-medium">
            {position === null ? "Thêm câu" : `${song ? "Dòng" : "Câu"} ${position + 1}`}
          </h3>
          {line && !song && <LineAudio line={line} />}
        </div>
        {position !== null && !locked && (
          <div className="flex items-center gap-1">
            <IconButton
              hint="Lên trên"
              label={`Đưa ${noun} ${position + 1} lên trên`}
              disabled={position === 0 || pending}
              onClick={busy(() => moveLineAction(lessonId, position, position - 1))}
            >
              <ArrowUp aria-hidden />
            </IconButton>
            <IconButton
              hint="Xuống dưới"
              label={`Đưa ${noun} ${position + 1} xuống dưới`}
              disabled={position === count - 1 || pending}
              onClick={busy(() => moveLineAction(lessonId, position, position + 1))}
            >
              <ArrowDown aria-hidden />
            </IconButton>
            <IconButton
              hint={`Xoá ${noun}`}
              label={`Xoá ${noun} ${position + 1}`}
              disabled={pending}
              onClick={busy(() => removeLineAction(lessonId, position))}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </div>
        )}
      </div>
      {!song && (
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field id={`${id}-speaker`} label="Người nói">
            <Input
              id={`${id}-speaker`}
              name="speaker"
              maxLength={40}
              defaultValue={line?.speaker}
              placeholder="Ví dụ: Anna"
            />
          </Field>
          <Field id={`${id}-voice`} label="Giọng">
            <Select
              name="voice"
              items={VOICE_ITEMS}
              defaultValue={line?.voice ?? "female"}
              required
              onValueChange={() => setDirty(true)}
            >
              <SelectTrigger id={`${id}-voice`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VOICE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Field id={`${id}-english`} label={song ? "Lời tiếng Anh" : "Câu tiếng Anh"}>
          <Textarea
            id={`${id}-english`}
            name="english"
            lang="en"
            rows={2}
            defaultValue={line?.english}
            spellCheck={false}
          />
        </Field>
        <Field id={`${id}-vietnamese`} label="Bản dịch tiếng Việt">
          <Textarea id={`${id}-vietnamese`} name="vietnamese" rows={2} defaultValue={line?.vietnamese} />
        </Field>
      </div>
      <div className="grid gap-4">
        <Field
          id={`${id}-spellings`}
          label="Cách viết khác"
          hint="Mỗi dòng một cụm từ liền nhau trong câu, dấu “=”, rồi cách viết khác."
        >
          <Textarea
            id={`${id}-spellings`}
            name="acceptedSpellings"
            lang="en"
            rows={2}
            spellCheck={false}
            defaultValue={line && formatAcceptedSpellings(line.acceptedSpellings)}
            placeholder={"colour = color\nten = 10"}
          />
        </Field>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <Button
        type="submit"
        variant={position === null ? "default" : "outline"}
        disabled={pending || (position !== null && !dirty)}
        className="self-start"
      >
        {position === null ? (
          <>
            <Plus />
            Thêm câu
          </>
        ) : pending ? (
          "Đang lưu…"
        ) : (
          `Lưu ${noun}`
        )}
      </Button>
    </form>
  );
}
