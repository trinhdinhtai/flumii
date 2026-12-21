"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye, EyeOff, Send, Trash2 } from "lucide-react";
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
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <Trash2 />
        Xoá đề
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá đề viết này?</AlertDialogTitle>
          <AlertDialogDescription>Đề sẽ bị xoá hẳn, không khôi phục được.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={remove}
          >
            Xoá
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
