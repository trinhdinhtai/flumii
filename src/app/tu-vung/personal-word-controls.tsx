"use client";

import { useActionState, useState, useTransition } from "react";
import { BookA, BookmarkX, EllipsisVertical, Pencil, Plus, Trash2 } from "lucide-react";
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
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOpenDictionary } from "@/app/dictionary-dialog";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { DEFINITION_MAX_LENGTH, PARTS_OF_SPEECH, type PersonalWordInput } from "@/core";
import {
  addPersonalWordAction,
  deletePersonalWordAction,
  editPersonalWordAction,
  type PersonalWordFormState,
} from "./personal-word-actions";
import { setWordSavedAction } from "./word-list-actions";

const PART_OF_SPEECH_ITEMS = PARTS_OF_SPEECH.map((value) => ({
  value,
  label: partOfSpeechLabel(value),
}));

type WordAction = (
  previous: PersonalWordFormState,
  formData: FormData,
) => Promise<PersonalWordFormState>;

/** The Learner's own Word, to edit. */
type PersonalWordValues = Required<PersonalWordInput> & { id: string };

/**
 * The two ways to add a Word: find one in the Dictionary, which saves it to
 * any list, or write a Personal Word into the list `listId`.
 */
export function AddWordButtons({ listId }: { listId: string }) {
  const [open, setOpen] = useState(false);
  const openDictionary = useOpenDictionary();
  return (
    <>
      {/* On the narrowest phones the labels need the room of the icons. */}
      <ButtonGroup
        aria-label="Thêm từ"
        className="max-sm:w-full max-sm:*:flex-1 max-[400px]:[&_svg]:hidden"
      >
        <Button variant="outline" size="lg" onClick={openDictionary}>
          <BookA aria-hidden />
          Thêm từ từ điển
        </Button>
        <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Thêm từ của bạn
        </Button>
      </ButtonGroup>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent className="sm:max-w-lg">
          {/* Mounted only while open, so each opening starts empty. */}
          <PersonalWordForm
            title="Thêm từ mới"
            description="Thêm một từ thư viện chưa có. Chỉ bạn thấy từ này."
            submitLabel="Thêm từ"
            action={(previous, formData) => addPersonalWordAction(listId, previous, formData)}
            saveExistingTo={listId}
            onDone={() => setOpen(false)}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

/**
 * What can be done with a Word in the list `listId`: taking it out, which
 * keeps its Card, and for one of the Learner's own, Sửa and Xoá.
 */
export function WordMenu({
  listId,
  word,
}: {
  listId: string;
  word: PersonalWordValues & { personal: boolean };
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Tuỳ chọn cho “${word.term}”`}
              className="text-muted-foreground hover:text-foreground"
            />
          }
        >
          <EllipsisVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {word.personal && (
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil aria-hidden />
              Sửa từ
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await setWordSavedAction(word.id, listId, false);
              })
            }
          >
            <BookmarkX aria-hidden />
            Bỏ khỏi danh sách
          </DropdownMenuItem>
          {word.personal && (
            <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden />
              Xoá từ
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ResponsiveDialog open={editing} onOpenChange={setEditing}>
        <ResponsiveDialogContent className="sm:max-w-lg">
          <PersonalWordForm
            title="Sửa từ"
            description="Tiến độ học và lịch ôn tập của từ vẫn giữ nguyên."
            submitLabel="Lưu"
            word={word}
            action={(previous, formData) => editPersonalWordAction(word.id, previous, formData)}
            onDone={() => setEditing(false)}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog
        alert
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) setError(null);
        }}
      >
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Xoá từ “{word.term}”?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Từ sẽ bị xoá khỏi mọi danh sách của bạn, cùng tiến độ học và lịch
              ôn tập của nó. Không thể hoàn tác.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await deletePersonalWordAction(word.id);
                  setError(result.error);
                  if (!result.error) setDeleting(false);
                })
              }
            >
              Xoá từ
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

/**
 * The fields of a Personal Word, sent with `action`. When the Word exists
 * already and `saveExistingTo` is given, offers to save that one there.
 */
function PersonalWordForm({
  title,
  description,
  submitLabel,
  word,
  action,
  saveExistingTo,
  onDone,
}: {
  title: string;
  description: string;
  submitLabel: string;
  word?: PersonalWordValues;
  action: WordAction;
  saveExistingTo?: string;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: PersonalWordFormState, formData: FormData) => {
      const next = await action(previous, formData);
      if (!next.error) onDone();
      return next;
    },
    { error: null },
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const existing = state.existing;
  // React empties the form after each send; an error shows what was sent again.
  const values = state.values ?? word;

  function saveExisting(wordId: string, listId: string) {
    startSaving(async () => {
      const result = await setWordSavedAction(wordId, listId, true);
      setSaveError(result.error);
      if (!result.error) onDone();
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Từ" name="term" word={values} required autoFocus lang="en" placeholder="Ví dụ: onboarding" />
        <div className="flex flex-col gap-2">
          <Label htmlFor="personal-word-partOfSpeech">Loại từ</Label>
          <Select
            name="partOfSpeech"
            items={PART_OF_SPEECH_ITEMS}
            defaultValue={word?.partOfSpeech ?? null}
            required
          >
            <SelectTrigger id="personal-word-partOfSpeech" className="w-full">
              <SelectValue placeholder="Chọn loại từ" />
            </SelectTrigger>
            <SelectContent>
              {PART_OF_SPEECH_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Field label="Nghĩa" name="meaning" word={values} required placeholder="Ví dụ: sự hội nhập nhân viên mới" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="IPA Anh (không bắt buộc)" name="ipaUk" word={values} />
        <Field label="IPA Mỹ (không bắt buộc)" name="ipaUs" word={values} />
      </div>
      <Field label="Câu ví dụ (không bắt buộc)" name="example" word={values} lang="en" />
      <Field label="Dịch câu ví dụ (không bắt buộc)" name="exampleTranslation" word={values} />
      <Field
        label="Định nghĩa tiếng Anh (không bắt buộc)"
        name="definition"
        word={values}
        lang="en"
        maxLength={DEFINITION_MAX_LENGTH}
      />
      <Field
        label="Định nghĩa tiếng Việt (không bắt buộc)"
        name="definitionTranslation"
        word={values}
        maxLength={DEFINITION_MAX_LENGTH}
      />

      <div aria-live="polite" className="flex min-h-5 flex-col items-start gap-2 text-sm">
        {state.error && <p className="text-destructive">{state.error}</p>}
        {existing && saveExistingTo && (
          <div className="flex w-full flex-col items-start gap-2 rounded-lg bg-muted p-3">
            <p>
              <span lang="en" className="font-medium">
                {existing.term}
              </span>{" "}
              <span className="text-muted-foreground italic">
                {partOfSpeechLabel(existing.partOfSpeech)}
              </span>{" "}
              · {existing.meaning}
            </p>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => saveExisting(existing.id, saveExistingTo)}
            >
              Lưu từ này vào danh sách
            </Button>
            {saveError && <p className="text-destructive">{saveError}</p>}
          </div>
        )}
      </div>

      <ResponsiveDialogFooter>
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

function Field({
  label,
  name,
  word,
  ...props
}: {
  label: string;
  name: keyof PersonalWordInput;
  word?: PersonalWordInput;
} & Omit<React.ComponentProps<typeof Input>, "name" | "id" | "defaultValue">) {
  const id = `personal-word-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} defaultValue={word?.[name]} {...props} />
    </div>
  );
}
