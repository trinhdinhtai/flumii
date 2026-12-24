"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  CopyPlus,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash2,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MAX_WORD_LIST_NAME } from "@flumii/core";
import { wordListPath } from "@/app/tu-vung-labels";
import {
  copyWordsToListAction,
  createWordListAction,
  deleteWordListAction,
  renameWordListAction,
  saveWordToNewListAction,
  setWordSavedAction,
  type SaveToNewListState,
  type WordListFormState,
} from "./word-list-actions";

/** Said when an action got no answer, as offline: left to throw, it would take the page down. */
const NO_ANSWER = { error: "Chưa lưu được. Hãy kiểm tra kết nối mạng rồi thử lại." };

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
      const next: SaveToNewListState = await action(previous, formData).catch(() => NO_ANSWER);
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

/**
 * The tile that makes a new Word List, last among the lists' cards and as
 * tall as they are, saying how many of their `max` the Learner has made.
 * Off once they have them all, saying why.
 */
export function CreateWordListButton({ own, max }: { own: number; max: number }) {
  const [open, setOpen] = useState(false);
  const full = own >= max;
  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={full}
        className="h-full min-h-24 w-full flex-col gap-1 rounded-2xl border-dashed bg-transparent p-4 whitespace-normal text-muted-foreground hover:border-primary/50 hover:bg-transparent hover:text-foreground dark:bg-transparent dark:hover:bg-transparent"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Plus aria-hidden />
          Tạo danh sách
        </span>
        <span className="text-sm font-normal tabular-nums">
          {full
            ? `Bạn đã có đủ ${max} danh sách. Hãy xoá bớt một danh sách để tạo thêm.`
            : `${own}/${max} danh sách`}
        </span>
      </Button>
      <NameDialog
        open={open}
        onOpenChange={setOpen}
        title="Tạo danh sách mới"
        submitLabel="Tạo danh sách"
        action={createWordListAction}
      />
    </>
  );
}

type ListChoice = { id: string; name: string; saved: boolean };

/**
 * The menu of a Word List: adding its Words to another list, and Đổi tên
 * and Xoá for the Learner's own lists, which "Đã lưu" is not.
 */
export function WordListMenu({
  list,
  otherLists,
}: {
  list: { id: string; name: string; saved: boolean; wordCount: number };
  /** The Learner's other lists, to add this one's Words to. */
  otherLists: ListChoice[];
}) {
  const [copying, setCopying] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canCopy = list.wordCount > 0 && otherLists.length > 0;
  if (list.saved && !canCopy) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon" aria-label="Tuỳ chọn danh sách" />}
        >
          <EllipsisVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {canCopy && (
            <DropdownMenuItem onClick={() => setCopying(true)}>
              <CopyPlus aria-hidden />
              Thêm các từ vào danh sách khác
            </DropdownMenuItem>
          )}
          {!list.saved && (
            <>
              <DropdownMenuItem onClick={() => setRenaming(true)}>
                <Pencil aria-hidden />
                Đổi tên
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
                <Trash2 aria-hidden />
                Xoá danh sách
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ResponsiveDialog open={copying} onOpenChange={setCopying}>
        <ResponsiveDialogContent>
          {/* Mounted only while open, so each opening starts afresh. */}
          <CopyWordsForm list={list} otherLists={otherLists} />
        </ResponsiveDialogContent>
      </ResponsiveDialog>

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

/**
 * Picks another of the Learner's lists and adds every Word of `list` to it,
 * then says how many it took and links to it.
 */
function CopyWordsForm({
  list,
  otherLists,
}: {
  list: { id: string; name: string; wordCount: number };
  otherLists: ListChoice[];
}) {
  const [targetId, setTargetId] = useState(otherLists[0].id);
  const [result, setResult] = useState<{ added: number; target: ListChoice } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const items = otherLists.map((l) => ({ value: l.id, label: l.name }));

  if (result) {
    const { added, target } = result;
    return (
      <>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Đã thêm từ</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {added > 0
              ? `Đã thêm ${added} từ vào “${target.name}”.`
              : `Mọi từ trong “${list.name}” đã có sẵn trong “${target.name}”.`}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Đóng</ResponsiveDialogClose>
          <Button render={<Link href={wordListPath(target)} />} nativeButton={false}>
            Xem “{target.name}”
          </Button>
        </ResponsiveDialogFooter>
      </>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const next = await copyWordsToListAction(list.id, targetId);
          setError(next.error);
          const target = otherLists.find((l) => l.id === targetId)!;
          if (!next.error) setResult({ added: next.added ?? 0, target });
        });
      }}
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>Thêm các từ vào danh sách khác</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {list.wordCount} từ trong “{list.name}” sẽ được thêm vào danh sách bạn chọn; từ đã có
          sẵn ở đó giữ nguyên. “{list.name}” không đổi.
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <div className="flex flex-col gap-2">
        <Label id="copy-target-label">Danh sách nhận</Label>
        <Select items={items} value={targetId} onValueChange={(value) => value && setTargetId(value)}>
          <SelectTrigger aria-labelledby="copy-target-label" className="w-full">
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
        <p aria-live="polite" className="min-h-5 text-sm text-destructive">
          {error}
        </p>
      </div>
      <ResponsiveDialogFooter>
        <Button type="submit" disabled={pending}>
          Thêm từ
        </Button>
      </ResponsiveDialogFooter>
    </form>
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
  /**
   * Told the list the Word went into, or out of, to bring `lists` and
   * `holding` up to date where the page does not do it by itself.
   */
  onSaved?: (listId: string, saved: boolean) => void;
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
      const result = await setWordSavedAction(word.id, listId, checked).catch(() => NO_ANSWER);
      setNotice(result.error);
      if (!result.error) onSaved?.(listId, checked);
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
          if (state.listId) onSaved?.(state.listId, true);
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
