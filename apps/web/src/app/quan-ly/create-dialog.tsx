"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Plus } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";

/**
 * The button that adds one of a list, and the short form it opens. The form
 * closes once `action` answers without an error; an action may also redirect
 * to what it made.
 */
export function CreateDialog({
  trigger,
  title,
  description,
  submit,
  action,
  children,
}: {
  trigger: string;
  title: string;
  description?: string;
  submit: string;
  action: (previous: { error: string | null }, formData: FormData) => Promise<{ error: string | null }>;
  /** The fields. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <ResponsiveDialogTrigger render={<Button />}>
        <Plus />
        {trigger}
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <form
          // Not `action`: React would clear the fields after a refusal.
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            setError(null);
            startTransition(async () => {
              const result = await action({ error: null }, formData);
              if (result.error) setError(result.error);
              else setOpen(false);
            });
          }}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
            {description && <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>}
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody>
            {children}
            <p aria-live="polite" className="text-sm text-destructive empty:hidden">
              {error}
            </p>
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button type="button" variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? "Đang tạo…" : submit}
            </Button>
          </ResponsiveDialogFooter>
        </form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
