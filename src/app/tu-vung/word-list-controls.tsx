"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import {
  Bookmark,
  BookmarkCheck,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MAX_WORD_LIST_NAME } from "@/core";
import {
  createWordListAction,
  deleteWordListAction,
  renameWordListAction,
  saveWordToNewListAction,
  setWordSavedAction,
  type SaveToNewListState,
  type WordListFormState,
} from "./word-list-actions";

type NameAction = (
  previous: SaveToNewListState,
  formData: FormData,
) => Promise<SaveToNewListState>;

/**
 * A dialog asking for a Word List's name, sent with `action`. It closes
 * once the action succeeds, unless `onDone` returns false to keep it open.
 */
function NameDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  defaultName = "",
  action,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel: string;
  defaultName?: string;
  action: NameAction;
  onDone?: (state: SaveToNewListState) => boolean | void;
}) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent>
        {/* Mounted only while open, so each opening starts without the last error. */}
        <NameForm
          title={title}
          description={description}
          submitLabel={submitLabel}
          defaultName={defaultName}
          action={action}
          onDone={(state) => {
            if (onDone?.(state) !== false) onOpenChange(false);
          }}
        />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function NameForm({
  title,
  description,
  submitLabel,
  defaultName,
  action,
  onDone,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  defaultName: string;
  action: NameAction;
  onDone: (state: SaveToNewListState) => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: SaveToNewListState, formData: FormData) => {
      const next = await action(previous, formData);
      if (!next.error) onDone(next);
      return next;
    },
    { error: null },
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
        {description && <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>}
      </ResponsiveDialogHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="word-list-name">Tên danh sách</Label>
        <Input
          id="word-list-name"
          name="name"
          required
          autoFocus
          maxLength={MAX_WORD_LIST_NAME}
          defaultValue={defaultName}
          placeholder="Ví dụ: Từ gặp khi đi làm"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "word-list-name-error" : undefined}
        />
        <p id="word-list-name-error" aria-live="polite" className="min-h-5 text-sm text-destructive">
          {state.error}
        </p>
      </div>
      <ResponsiveDialogFooter>
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

/** The button that makes a new Word List, disabled once the Learner has them all. */
export function CreateWordListButton({ full, max }: { full: boolean; max: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button onClick={() => setOpen(true)} disabled={full}>
        <Plus aria-hidden />
        Tạo danh sách
      </Button>
      {full && (
        <p className="text-sm text-muted-foreground">
          Bạn đã có đủ {max} danh sách. Hãy xoá bớt một danh sách để tạo thêm.
        </p>
      )}
      <NameDialog
        open={open}
        onOpenChange={setOpen}
        title="Tạo danh sách mới"
        submitLabel="Tạo danh sách"
        action={createWordListAction}
      />
    </div>
  );
}

/** Đổi tên and Xoá for one of the Learner's own lists. */
export function WordListMenu({ list }: { list: { id: string; name: string } }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon" aria-label="Tuỳ chọn danh sách" />}
        >
          <EllipsisVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setRenaming(true)}>
            <Pencil aria-hidden />
            Đổi tên
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden />
            Xoá danh sách
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <NameDialog
        key={list.name}
        open={renaming}
        onOpenChange={setRenaming}
        title="Đổi tên danh sách"
        submitLabel="Lưu"
        defaultName={list.name}
        action={(previous, formData) => renameWordListAction(list.id, previous, formData)}
      />

      <ResponsiveDialog alert open={deleting} onOpenChange={setDeleting}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Xoá danh sách “{list.name}”?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Các từ trong danh sách vẫn giữ nguyên tiến độ học và lịch ôn tập.
              Không thể hoàn tác việc xoá danh sách.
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
                  const result: WordListFormState = await deleteWordListAction(list.id);
                  setError(result.error);
                })
              }
            >
              Xoá danh sách
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

/** Takes a Word out of a list; its Card stays. */
export function RemoveWordButton({
  listId,
  word,
}: {
  listId: string;
  word: { id: string; term: string };
}) {
  const [pending, startTransition] = useTransition();
  const label = `Bỏ “${word.term}” khỏi danh sách`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await setWordSavedAction(word.id, listId, false);
              })
            }
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <X aria-hidden />
      </TooltipTrigger>
      <TooltipContent>Bỏ khỏi danh sách</TooltipContent>
    </Tooltip>
  );
}

/**
 * Saves a Word to the list `list` in one press, or takes it out again. With
 * `compact` it is an icon for the pointer alone, beside a fuller way to save.
 */
export function SaveToListButton({
  word,
  list,
  saved,
  onSaved,
  compact = false,
}: {
  word: { id: string; term: string };
  list: { id: string; name: string };
  /** Whether the list holds the Word now. */
  saved: boolean;
  /** Brings `saved` up to date where the page does not do it by itself. */
  onSaved?: () => Promise<void>;
  compact?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    startTransition(async () => {
      setOptimistic(!optimistic);
      const result = await setWordSavedAction(word.id, list.id, !optimistic);
      setError(result.error);
      await onSaved?.();
    });
  }

  const icon = optimistic ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />;
  const label = optimistic ? `Bỏ khỏi “${list.name}”` : `Lưu vào “${list.name}”`;
  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              tabIndex={-1}
              aria-label={`${label}: ${word.term}`}
              aria-invalid={error ? true : undefined}
              onClick={toggle}
              className={optimistic ? "text-primary" : "text-muted-foreground hover:text-foreground"}
            />
          }
        >
          {icon}
        </TooltipTrigger>
        <TooltipContent>{error ?? label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant={optimistic ? "outline" : "default"} onClick={toggle}>
        {icon}
        {label}
      </Button>
      <p aria-live="polite" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}

/**
 * Saves a Word to the Learner's lists: a menu of every list, ticked where
 * the Word is, and a way to save it to a new list.
 */
export function SaveWordMenu({
  word,
  lists,
  holding,
  onSaved,
}: {
  word: { id: string; term: string };
  lists: { id: string; name: string }[];
  /** The ids of the lists that hold the Word now. */
  holding: string[];
  /** Brings `lists` and `holding` up to date where the page does not do it by itself. */
  onSaved?: () => Promise<void>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(
    holding,
    (current: string[], change: { listId: string; saved: boolean }) =>
      change.saved
        ? [...current, change.listId]
        : current.filter((id) => id !== change.listId),
  );
  const [, startTransition] = useTransition();
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const saved = optimistic.length > 0;
  const label = saved ? `Đã lưu “${word.term}”` : `Lưu “${word.term}”`;

  function toggle(listId: string, checked: boolean) {
    startTransition(async () => {
      setOptimistic({ listId, saved: checked });
      const result = await setWordSavedAction(word.id, listId, checked);
      setNotice(result.error);
      await onSaved?.();
    });
  }

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    className={saved ? "text-primary" : "text-muted-foreground hover:text-foreground"}
                  />
                }
              />
            }
          >
            {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
          </TooltipTrigger>
          <TooltipContent>{saved ? "Đã lưu vào danh sách" : "Lưu vào danh sách"}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Lưu vào danh sách</DropdownMenuLabel>
            {lists.map((list) => (
              <DropdownMenuCheckboxItem
                key={list.id}
                checked={optimistic.includes(list.id)}
                onCheckedChange={(checked) => toggle(list.id, checked)}
                closeOnClick={false}
              >
                <span className="truncate">{list.name}</span>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Danh sách mới…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <NameDialog
        open={creating}
        onOpenChange={setCreating}
        title="Lưu vào danh sách mới"
        description={`Tạo danh sách mới và lưu “${word.term}” vào đó.`}
        submitLabel="Tạo và lưu"
        action={(previous, formData) => saveWordToNewListAction(word.id, previous, formData)}
        onDone={(state) => {
          void onSaved?.();
          setNotice(
            state.fellBack
              ? `Bạn đã có đủ danh sách nên “${word.term}” được lưu vào “Đã lưu”.`
              : null,
          );
        }}
      />

      <ResponsiveDialog alert open={notice !== null} onOpenChange={(open) => !open && setNotice(null)}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Lưu từ</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{notice}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button />}>Đã hiểu</ResponsiveDialogClose>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
