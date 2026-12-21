"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DictationLine, DictationVoice } from "@flumii/core";
import { moveLineAction, removeLineAction, saveLineAction, saveSongLineAction } from "../../actions";
import {
  formatAcceptedSpellings,
  parseAcceptedSpellings,
  VOICE_ITEMS,
} from "../../labels";
import { IconButton } from "../../icon-button";
import { LineAudio } from "./lesson-publishing";

/**
 * Every line of a Dictation Lesson, each editable. A draft also has a
 * form for one more and lets lines be moved and removed; a published or
 * hidden lesson keeps its lines where they are. The lines of a Song
 * Lesson come from its lyrics: they have no speaker, voice or audio, and
 * none is added here.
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
          Anh hoặc giọng thì audio mới được tạo trước, xong mới lưu.
        </p>
      ) : (
        lines.length === 0 && (
          <p className="text-muted-foreground">Bài chưa có câu nào. Thêm câu đầu tiên ở dưới.</p>
        )
      )}
      <ol className="flex flex-col gap-4">
        {lines.map((line) => (
          <li key={`${line.position}:${JSON.stringify(line)}`}>
            <LineForm lessonId={lessonId} line={line} count={lines.length} locked={locked} song={song} />
          </li>
        ))}
      </ol>
      {!locked && !song && (
        <LineForm key={lines.length} lessonId={lessonId} count={lines.length} locked={false} song={false} />
      )}
    </section>
  );
}

function LineForm({
  lessonId,
  line,
  count,
  locked,
  song,
}: {
  lessonId: string;
  /** The line to edit; none for a new line. */
  line?: DictationLine;
  count: number;
  /** Whether the line stays where it is, as in a published or hidden lesson. */
  locked: boolean;
  /** Whether the line is a line of a song, with no speaker, voice or audio. */
  song: boolean;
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
      className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10"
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

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
