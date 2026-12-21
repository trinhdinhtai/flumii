"use client";

import { useActionState, useRef, useState, useTransition, type ReactNode } from "react";
import { ImageUp, Pencil, Trash2 } from "lucide-react";
import { LearnerAvatar } from "@/components/learner-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { MAX_LEARNER_NAME } from "@flumii/core/learner-name";
import { squareAvatar } from "@/lib/avatar-image";
import {
  removeAvatarAction,
  renameSelfAction,
  uploadAvatarAction,
  type RenameState,
} from "./actions";

const TITLE = "Sửa hồ sơ";
const DESCRIPTION = "Mọi người học trên Flumii sẽ thấy ảnh và tên này.";

/**
 * Sửa hồ sơ on the Learner's own Profile: a dialog to change their avatar
 * and name, or on phones and upright tablets a drawer from the bottom.
 * Without `canUpload` (no R2 here) an avatar can only be removed.
 */
export function EditProfileButton({
  name,
  image,
  canUpload,
}: {
  name: string;
  image: string | null;
  canUpload: boolean;
}) {
  const [open, setOpen] = useState(false);
  const touch = useTouchLayout();

  const trigger = (
    <Button variant="outline" onClick={() => setOpen(true)}>
      <Pencil aria-hidden />
      Sửa hồ sơ
    </Button>
  );
  // Mounted only while open, so each opening starts without the last error.
  const form = (footer: string) => (
    <div className="flex flex-col gap-6">
      <AvatarPicker name={name} image={image} canUpload={canUpload} />
      <EditProfileForm name={name} footerClassName={footer} onDone={() => setOpen(false)} />
    </div>
  );

  if (touch) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{TITLE}</DrawerTitle>
              <DrawerDescription>{DESCRIPTION}</DrawerDescription>
            </DrawerHeader>
            <Body>{form("[&>button]:h-11 [&>button]:w-full")}</Body>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{TITLE}</DialogTitle>
            <DialogDescription>{DESCRIPTION}</DialogDescription>
          </DialogHeader>
          {form("flex justify-end")}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Body({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-lg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

/**
 * The Learner's avatar with Chọn ảnh and Gỡ ảnh. A chosen picture is cut to
 * its middle square and made small in the browser, then uploaded at once.
 */
function AvatarPicker({
  name,
  image,
  canUpload,
}: {
  name: string;
  image: string | null;
  canUpload: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function upload(file: File) {
    setError(null);
    setBusy("upload");
    startTransition(async () => {
      let square: Blob;
      try {
        square = await squareAvatar(file);
      } catch {
        setError("Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG khác.");
        return;
      }
      const formData = new FormData();
      formData.set("image", square);
      const result = await uploadAvatarAction(formData);
      setError(result.error);
    });
  }

  function remove() {
    setError(null);
    setBusy("remove");
    startTransition(async () => {
      const result = await removeAvatarAction();
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <LearnerAvatar name={name} image={image} className="size-16" fallbackClassName="text-xl" />
        <div className="flex flex-wrap gap-2">
          {canUpload && (
            <>
              <input
                ref={input}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) upload(file);
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => input.current?.click()}
              >
                <ImageUp aria-hidden />
                {pending && busy === "upload" ? "Đang tải ảnh…" : "Chọn ảnh"}
              </Button>
            </>
          )}
          {image && (
            <Button type="button" variant="ghost" disabled={pending} onClick={remove}>
              <Trash2 aria-hidden />
              {pending && busy === "remove" ? "Đang gỡ…" : "Gỡ ảnh"}
            </Button>
          )}
        </div>
      </div>
      <p aria-live="polite" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}

function EditProfileForm({
  name,
  footerClassName,
  onDone,
}: {
  name: string;
  footerClassName: string;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: RenameState, formData: FormData) => {
      const next = await renameSelfAction(previous, formData);
      if (!next.error) onDone();
      return next;
    },
    { error: null },
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="learner-name">Tên hiển thị</Label>
        <Input
          id="learner-name"
          name="name"
          required
          autoFocus
          maxLength={MAX_LEARNER_NAME}
          defaultValue={name}
          placeholder="Ví dụ: Ngọc Hân"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "learner-name-error" : undefined}
        />
        <p id="learner-name-error" aria-live="polite" className="min-h-5 text-sm text-destructive">
          {state.error}
        </p>
      </div>
      <div className={footerClassName}>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
      </div>
    </form>
  );
}
