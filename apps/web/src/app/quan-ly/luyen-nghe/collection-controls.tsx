"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  createCollectionAction,
  deleteCollectionAction,
  moveCollectionAction,
  renameCollectionAction,
} from "./actions";
import { CreateDialog } from "../create-dialog";
import { IconButton } from "./icon-button";

const NAME_MAX = 60;

/** Adds a Dictation Collection at the end of the list. */
export function CreateCollectionForm() {
  return (
    <CreateDialog
      trigger="Thêm bộ bài nghe"
      title="Thêm bộ bài nghe"
      description="Bộ mới đứng cuối danh sách."
      submit="Thêm bộ"
      action={createCollectionAction}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="collection-name">Tên bộ</Label>
        <Input
          id="collection-name"
          name="name"
          required
          maxLength={NAME_MAX}
          placeholder="Ví dụ: Phỏng vấn xin việc"
        />
      </div>
    </CreateDialog>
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
    <div className="flex shrink-0 items-center pr-2 sm:gap-1">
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
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <ResponsiveDialogTrigger
              render={<Button variant="ghost" size="icon" aria-label={`Đổi tên “${collection.name}”`} />}
            />
          }
        >
          <Pencil aria-hidden />
        </TooltipTrigger>
        <TooltipContent>Đổi tên</TooltipContent>
      </Tooltip>
      <ResponsiveDialogContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(new FormData(event.currentTarget));
          }}
          className="flex flex-col gap-4"
        >
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Đổi tên bộ bài nghe</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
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
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button type="button" variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button type="submit" disabled={pending}>
              Lưu
            </Button>
          </ResponsiveDialogFooter>
        </form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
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
    <ResponsiveDialog alert onOpenChange={() => setError(null)}>
      <Tooltip>
        <TooltipTrigger
          render={
            <ResponsiveDialogTrigger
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
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Xoá bộ “{collection.name}”?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {collection.lessonCount > 0
              ? `Bộ này còn ${collection.lessonCount} bài. Chỉ xoá được bộ không còn bài nào.`
              : "Bộ bài nghe trống này sẽ bị xoá hẳn."}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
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
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
