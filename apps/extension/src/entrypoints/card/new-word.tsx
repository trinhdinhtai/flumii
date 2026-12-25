import { useEffect, useId, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";
import type { PersonalWordInput, WordListSummary } from "@flumii/core";
import { PARTS_OF_SPEECH, partOfSpeechLabel } from "@flumii/core/part-of-speech";
import {
  PERSONAL_WORD_ERRORS,
  personalWordFrom,
  personalWordProblems,
  type PersonalWordProblem,
} from "@flumii/core/personal-word-form";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { openSignIn, type Adding, type ExistingWord, type Saving } from "@/lib/flumii";
import { ask, unreachable } from "@/lib/messages";

/** As the app says it (personal-word-controls.tsx). */
const NOT_SAVED = "Chưa lưu được từ. Hãy kiểm tra kết nối mạng rồi thử lại.";

const PART_OF_SPEECH_ITEMS = PARTS_OF_SPEECH.map((value) => ({ value, label: partOfSpeechLabel(value) }));

/** For what a keyboard would "correct": an English word, its sound. */
const AS_TYPED = { autoCapitalize: "none", autoCorrect: "off", autoComplete: "off", spellCheck: false } as const;

/** Why the Word was not added. */
type Refusal = { error: string; existing?: ExistingWord; signedOut?: boolean };

/**
 * The form to write a Personal Word into a list the Learner picks, as the
 * app's own (personal-word-controls.tsx). It starts with `term`, and the
 * sentence of the page as its `example`, which goes to Flumii only as the
 * Learner saves the Word.
 */
export function NewWord({
  term,
  example,
  lists,
  onLists,
  onDone,
  onCancel,
}: {
  term: string;
  example: string | null;
  lists: WordListSummary[];
  /** Told the lists as they are after a try that failed. */
  onLists: (lists: WordListSummary[]) => void;
  /** The Word `term` is in a list now; `notice` says so. */
  onDone: (term: string, notice: string) => void;
  onCancel: () => void;
}) {
  const [pickedList, setPickedList] = useState<string | null>(null);
  const [partOfSpeech, setPartOfSpeech] = useState<string | null>(null);
  const [problems, setProblems] = useState<PersonalWordProblem[]>([]);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [pending, startTransition] = useTransition();
  const refused = useRef<HTMLDivElement>(null);
  const id = useId();

  // Sent with Enter from a field further up, it would be out of sight.
  useEffect(() => {
    if (refusal) refused.current?.scrollIntoView({ block: "nearest" });
  }, [refusal]);

  // Đã lưu until another is picked, or once that one is deleted elsewhere.
  const list = lists.find((each) => each.id === pickedList) ?? lists.find((each) => each.saved) ?? lists[0];

  /** The Learner changed the field `name`: what was said of it no longer holds. */
  function changeField(name: string) {
    setProblems((names) => names.filter((each) => each !== name));
    if (name === "term" || name === "partOfSpeech") setRefusal(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field may send again while the first is on its way.
    if (pending) return;
    const sent = new FormData(event.currentTarget);
    const word = { ...personalWordFrom((name) => sent.get(name)), partOfSpeech: partOfSpeech ?? "" };
    const wrong = personalWordProblems(word);
    setProblems(wrong);
    if (wrong.length > 0) {
      document.getElementById(`${id}-${wrong[0]}`)?.focus();
      return;
    }
    startTransition(async () => {
      const answer = await ask({ type: "add-word", listId: list.id, word }).catch(unreachable);
      take(answer, word.term, `Đã thêm “${word.term.trim()}” vào “${list.name}”.`);
    });
  }

  function saveExisting({ id: wordId, term }: ExistingWord) {
    startTransition(async () => {
      const answer = await ask({ type: "save-word", wordId, listId: list.id, saved: true }).catch(unreachable);
      take(answer, term, `Đã lưu “${term}” vào “${list.name}”.`);
    });
  }

  /** Takes in what came of saving `saved`, which `notice` tells of. */
  function take(answer: Adding | Saving, saved: string, notice: string) {
    if (answer.status === "saved") return onDone(saved, notice);
    if (answer.status === "refused") {
      onLists(answer.lists);
      setRefusal({ error: answer.error, existing: "existing" in answer ? answer.existing : undefined });
    } else if (answer.status === "signed-out") {
      // The form stays, with what is written in it.
      setRefusal({ error: "Đăng nhập Flumii rồi bấm lưu lại.", signedOut: true });
    } else {
      // A Word found to exist stays on offer.
      setRefusal((last) => ({ error: NOT_SAVED, existing: last?.existing }));
    }
  }

  const field = (name: keyof PersonalWordInput, label: string, optional = true) => ({
    id: `${id}-${name}`,
    label: optional ? `${label} (không bắt buộc)` : label,
    error: (problems as string[]).includes(name) ? PERSONAL_WORD_ERRORS[name as PersonalWordProblem] : undefined,
  });

  return (
    <form
      // What is wrong is said here, in Vietnamese; the browser says it in its own language.
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={submit}
      onInput={(event) => changeField((event.target as HTMLInputElement).name)}
      className="flex flex-col gap-4"
    >
      <h2 id={`${id}-title`} className="pr-8 text-base font-semibold">
        Thêm từ mới
      </h2>
      <Field id={`${id}-list`} label="Lưu vào">
        {(props) => (
          <Select
            items={lists.map(({ id: value, name: label }) => ({ value, label }))}
            value={list.id}
            onValueChange={setPickedList}
          >
            <SelectTrigger {...props} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {lists.map(({ id: value, name }) => (
                <SelectItem key={value} value={value}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field {...field("term", "Từ", false)}>
        {(props) => <Input {...props} className="text-sm" name="term" defaultValue={term} autoFocus lang="en" {...AS_TYPED} />}
      </Field>
      <Field {...field("partOfSpeech", "Loại từ", false)}>
        {(props) => (
          <Select
            items={PART_OF_SPEECH_ITEMS}
            value={partOfSpeech}
            onValueChange={(value) => {
              setPartOfSpeech(value);
              changeField("partOfSpeech");
            }}
          >
            <SelectTrigger {...props} className="w-full">
              <SelectValue placeholder="Chọn loại từ" />
            </SelectTrigger>
            <SelectContent>
              {PART_OF_SPEECH_ITEMS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field {...field("meaning", "Nghĩa", false)}>
        {(props) => <Input {...props} className="text-sm" name="meaning" autoComplete="off" />}
      </Field>
      <Field {...field("example", "Câu ví dụ")}>
        {(props) => <Sentence {...props} name="example" defaultValue={example ?? ""} lang="en" />}
      </Field>
      <Field {...field("exampleTranslation", "Dịch câu ví dụ")}>
        {(props) => <Sentence {...props} name="exampleTranslation" />}
      </Field>
      <Field {...field("ipaUk", "IPA Anh")}>{(props) => <Input {...props} className="text-sm" name="ipaUk" {...AS_TYPED} />}</Field>
      <Field {...field("ipaUs", "IPA Mỹ")}>{(props) => <Input {...props} className="text-sm" name="ipaUs" {...AS_TYPED} />}</Field>
      <Field {...field("definition", "Định nghĩa tiếng Anh")}>
        {(props) => <Sentence {...props} name="definition" lang="en" />}
      </Field>
      <Field {...field("definitionTranslation", "Định nghĩa tiếng Việt")}>
        {(props) => <Sentence {...props} name="definitionTranslation" />}
      </Field>

      {/* Always there, so a screen reader hears what appears; empty, it takes no room. */}
      <div ref={refused} aria-live="polite" className="flex flex-col items-start gap-2 empty:-mt-4">
        {refusal && <p className="text-destructive">{refusal.error}</p>}
        {refusal?.signedOut && (
          <Button variant="outline" size="sm" onClick={openSignIn}>
            Đăng nhập Flumii
          </Button>
        )}
        {refusal?.existing && (
          <div className="flex w-full flex-col items-start gap-2 rounded-lg bg-muted p-3">
            <p>
              <span lang="en" className="font-medium">
                {refusal.existing.term}
              </span>{" "}
              <span className="text-muted-foreground italic">
                {partOfSpeechLabel(refusal.existing.partOfSpeech)}
              </span>
            </p>
            <p>{refusal.existing.meaning}</p>
            <Button size="sm" disabled={pending} focusableWhenDisabled onClick={() => saveExisting(refusal.existing!)}>
              Lưu từ này vào danh sách
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        {/* Focusable while it waits, so focus is not lost when the Word is refused. */}
        <Button type="submit" disabled={pending} focusableWhenDisabled>
          {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
          {pending ? "Đang lưu…" : "Lưu từ"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}

/** A label, the field `children` gives, and what is wrong with it, read out as it takes the focus. */
function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, ...(error && { "aria-invalid": true, "aria-describedby": `${id}-error` }) })}
      {error && (
        <p id={`${id}-error`} className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * A field for a sentence, which grows to show it all. It stays one line of
 * text: Enter sends the form, as in the other fields, unless a Vietnamese
 * keyboard is still composing a letter.
 */
function Sentence(props: ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      rows={1}
      className="min-h-8 resize-none py-[3px] text-sm leading-6"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }}
      {...props}
    />
  );
}
