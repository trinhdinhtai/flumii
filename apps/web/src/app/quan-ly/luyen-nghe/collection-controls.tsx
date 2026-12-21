"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  createCollectionAction,
  deleteCollectionAction,
  moveCollectionAction,
  renameCollectionAction,
  type FormState,
} from "./actions";
import { IconButton } from "./icon-button";

const NAME_MAX = 60;

/** Adds a Dictation Collection at the end of the list. */
export function CreateCollectionForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const next = await createCollectionAction(previous, formData);
      if (!next.error) formRef.current?.reset();
      return next;
    },
    { error: null },
  );

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <Label htmlFor="collection-name">Thêm bộ bài nghe</Label>
      <div className="flex gap-2">
        <Input
          id="collection-name"
          name="name"
          required
          maxLength={NAME_MAX}
          placeholder="Ví dụ: Phỏng vấn xin việc"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "collection-name-error" : undefined}
          className="max-w-xs"
        />
        <Button type="submit" disabled={pending}>
          Thêm
        </Button>
      </div>
      <p id="collection-name-error" aria-live="polite" className="min-h-5 text-sm text-destructive">
        {state.error}
      </p>
    </form>
  );
}

/** Rename, move and delete buttons of one Dictation Collection. */
export function CollectionControls({
  collection,
  first,
  last,
}: {
  collection: { id: string; name: string; lessonCount: number };
  first: boolean;
  last: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const move = (direction: "up" | "down") =>
    startTransition(() => moveCollectionAction(collection.id, direction));

  return (
    <div className="flex items-center gap-1">
      <IconButton
        label={`Đưa “${collection.name}” lên trên`}
        hint="Lên trên"
        disabled={first || pending}
        onClick={() => move("up")}
      >
        <ArrowUp aria-hidden />
      </IconButton>
      <IconButton
        label={`Đưa “${collection.name}” xuống dưới`}
        hint="Xuống dưới"
        disabled={last || pending}
        onClick={() => move("down")}
      >
        <ArrowDown aria-hidden />
      </IconButton>
      <RenameCollection collection={collection} />
      <DeleteCollection collection={collection} />
    </div>
  );
}

function RenameCollection({ collection }: { collection: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = `rename-${collection.id}`;

  function save(formData: FormData) {
    startTransition(async () => {
      const result = await renameCollectionAction(collection.id, String(formData.get("name") ?? ""));
      setError(result.error);
      if (!result.error) setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={<Button variant="ghost" size="icon" aria-label={`Đổi tên “${collection.name}”`} />}
            />
          }
        >
          <Pencil aria-hidden />
        </TooltipTrigger>
        <TooltipContent>Đổi tên</TooltipContent>
      </Tooltip>
      <DialogContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(new FormData(event.currentTarget));
          }}
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>Đổi tên bộ bài nghe</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>Tên mới</Label>
            <Input
              id={inputId}
              name="name"
              required
              maxLength={NAME_MAX}
              defaultValue={collection.name}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
            <p id={`${inputId}-error`} aria-live="polite" className="min-h-5 text-sm text-destructive">
              {error}
            </p>
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Huỷ</DialogClose>
            <Button type="submit" disabled={pending}>
              Lưu
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteCollection({
  collection,
}: {
  collection: { id: string; name: string; lessonCount: number };
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog onOpenChange={() => setError(null)}>
      <Tooltip>
        <TooltipTrigger
          render={
            <AlertDialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Xoá “${collection.name}”`}
                  className="text-muted-foreground hover:text-destructive"
                />
              }
            />
          }
        >
          <Trash2 aria-hidden />
        </TooltipTrigger>
        <TooltipContent>Xoá bộ</TooltipContent>
      </Tooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá bộ “{collection.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            {collection.lessonCount > 0
              ? `Bộ này còn ${collection.lessonCount} bài. Chỉ xoá được bộ không còn bài nào.`
              : "Bộ bài nghe trống này sẽ bị xoá hẳn."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError((await deleteCollectionAction(collection.id)).error);
              })
            }
          >
            Xoá
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
