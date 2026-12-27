"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye, EyeOff, Send, Trash2 } from "lucide-react";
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
import type { WritingPromptState } from "@flumii/core";
import { deleteWritingPromptAction, hideWritingPromptAction, publishWritingPromptAction } from "../actions";

const FAILED = "Không thực hiện được. Hãy tải lại trang rồi thử lại.";

/** Publishes, hides or shows again the Writing Prompt, as its state allows. */
export function PromptStateButton({ promptId, state }: { promptId: string; state: WritingPromptState }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: (id: string) => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action(promptId);
      } catch {
        setError(FAILED);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {state === "published" ? (
        <Button variant="outline" disabled={pending} onClick={() => run(hideWritingPromptAction)}>
          <EyeOff />
          Ẩn đề
        </Button>
      ) : (
        <Button disabled={pending} onClick={() => run(publishWritingPromptAction)}>
          {state === "hidden" ? <Eye /> : <Send />}
          {state === "hidden" ? "Bỏ ẩn đề" : "Đăng đề"}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Deletes the Writing Prompt once the Operator confirms. */
export function DeletePromptButton({ promptId }: { promptId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      try {
        const { error } = await deleteWritingPromptAction(promptId);
        setError(error);
      } catch (thrown) {
        // Leaving the page after deleting is not a failure.
        unstable_rethrow(thrown);
        setError(FAILED);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
    <ResponsiveDialog alert>
      <ResponsiveDialogTrigger render={<Button variant="destructive" />}>
        <Trash2 />
        Xoá đề
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Xoá đề viết này?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>Đề sẽ bị xoá hẳn, không khôi phục được.</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={remove}
          >
            Xoá
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
