"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { DICTATION_DESCRIPTION_MAX_LENGTH, type Level } from "@flumii/core";
import { LEVEL_ITEMS } from "../bai-doc/labels";
import {
  createLessonAction,
  deleteLessonAction,
  renameLessonAction,
  saveLessonDetailsAction,
  type FormState,
} from "./actions";

const TITLE_MAX = 120;

type CollectionOption = { id: string; name: string };

/** Starts a draft Dictation Lesson in the Collection `collectionId`. */
export function CreateLessonForm({ collectionId }: { collectionId: string }) {
  const [state, formAction, pending] = useActionState(createLessonAction, { error: null });

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Soạn bài mới</h2>
      <input type="hidden" name="collectionId" value={collectionId} />
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <TitleField id="new-lesson-title" disabled={pending} />
        <LevelField id="new-lesson-level" disabled={pending} />
      </div>
      <DescriptionField id="new-lesson-description" disabled={pending} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Plus />
          Tạo bản nháp
        </Button>
        <p aria-live="polite" className="text-sm text-destructive">
          {state.error}
        </p>
      </div>
    </form>
  );
}

/** The title, description, level and Collection of a Dictation Lesson, saved with one button. */
export function LessonDetailsForm({
  lessonId,
  collectionSlug,
  collections,
  title,
  description,
  level,
  collectionId,
}: {
  lessonId: string;
  collectionSlug: string;
  collections: CollectionOption[];
  title: string;
  description: string | null;
  level: Level;
  collectionId: string;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: FormState & { saved?: boolean }, formData: FormData) => {
      const next = await saveLessonDetailsAction(lessonId, collectionSlug, previous, formData);
      if (next.saved) setDirty(false);
      return next;
    },
    { error: null },
  );
  const changed = () => setDirty(true);
  const items = collections.map((c) => ({ value: c.id, label: c.name }));

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem_14rem]">
        <TitleField id="lesson-title" defaultValue={title} disabled={pending} onChange={changed} />
        <LevelField id="lesson-level" defaultValue={level} disabled={pending} onChange={changed} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="lesson-collection">Bộ bài nghe</Label>
          <Select
            name="collectionId"
            items={items}
            defaultValue={collectionId}
            disabled={pending}
            required
            onValueChange={changed}
          >
            <SelectTrigger id="lesson-collection" className="w-full">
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
        </div>
      </div>
      <DescriptionField id="lesson-description" defaultValue={description} disabled={pending} onChange={changed} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          Lưu thông tin bài
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : (
            state.saved && !dirty && <span className="text-muted-foreground">Đã lưu.</span>
          )}
        </p>
      </div>
    </form>
  );
}

/** The title and description of a published or hidden Dictation Lesson: the only details it may change. */
export function RenameLessonForm({
  lessonId,
  title,
  description,
}: {
  lessonId: string;
  title: string;
  description: string | null;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: FormState & { saved?: boolean }, formData: FormData) => {
      const next = await renameLessonAction(lessonId, previous, formData);
      if (next.saved) setDirty(false);
      return next;
    },
    { error: null },
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 sm:max-w-xl">
        <TitleField id="lesson-title" defaultValue={title} disabled={pending} onChange={() => setDirty(true)} />
        <DescriptionField
          id="lesson-description"
          defaultValue={description}
          disabled={pending}
          onChange={() => setDirty(true)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          Lưu tiêu đề và mô tả
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : (
            state.saved && !dirty && <span className="text-muted-foreground">Đã lưu.</span>
          )}
        </p>
      </div>
    </form>
  );
}

/** Deletes the draft once the Operator confirms. */
export function DeleteLessonButton({
  lessonId,
  collectionSlug,
}: {
  lessonId: string;
  collectionSlug: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" className="self-start" />}>
        <Trash2 />
        Xoá bản nháp
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá bản nháp này?</AlertDialogTitle>
          <AlertDialogDescription>
            Bài nghe và mọi câu của nó sẽ bị xoá hẳn, không khôi phục được.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() => startTransition(() => deleteLessonAction(lessonId, collectionSlug))}
          >
            Xoá
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function TitleField({
  id,
  defaultValue,
  disabled,
  onChange,
}: {
  id: string;
  defaultValue?: string;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Tiêu đề</Label>
      <Input
        id={id}
        name="title"
        required
        maxLength={TITLE_MAX}
        defaultValue={defaultValue}
        placeholder="Ví dụ: Gọi cà phê buổi sáng"
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

function DescriptionField({
  id,
  defaultValue,
  disabled,
  onChange,
}: {
  id: string;
  defaultValue?: string | null;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Mô tả (không bắt buộc)</Label>
      <Input
        id={id}
        name="description"
        maxLength={DICTATION_DESCRIPTION_MAX_LENGTH}
        defaultValue={defaultValue ?? ""}
        aria-describedby={`${id}-hint`}
        disabled={disabled}
        onChange={onChange}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        Một câu ngắn nói bài về điều gì. Đừng chép câu trong bài, vì sẽ lộ đáp án.
      </p>
    </div>
  );
}

export function LevelField({
  id,
  defaultValue,
  disabled,
  onChange,
}: {
  id: string;
  defaultValue?: Level;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Trình độ</Label>
      <Select
        name="level"
        items={LEVEL_ITEMS}
        defaultValue={defaultValue ?? null}
        disabled={disabled}
        required
        onValueChange={() => onChange?.()}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder="Chọn trình độ" />
        </SelectTrigger>
        <SelectContent>
          {LEVEL_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
