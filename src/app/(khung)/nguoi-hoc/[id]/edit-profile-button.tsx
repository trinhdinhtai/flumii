"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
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
import { MAX_LEARNER_NAME } from "@/core/learner-name";
import { renameSelfAction, type RenameState } from "./actions";

const TITLE = "Sửa hồ sơ";
const DESCRIPTION = "Mọi người học trên Flumii sẽ thấy tên này.";

/**
 * Sửa hồ sơ on the Learner's own Profile: a dialog to change their name,
 * or on phones and upright tablets a drawer from the bottom.
 */
export function EditProfileButton({ name }: { name: string }) {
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
    <EditProfileForm name={name} footerClassName={footer} onDone={() => setOpen(false)} />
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
