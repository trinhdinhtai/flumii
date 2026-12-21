"use client";

import { useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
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
import type { Length, Level, Topic } from "@flumii/core";
import {
  deletePassageAction,
  publishPassageAction,
  setPassageDetailsAction,
} from "../actions";
import { PassageDetailsFields } from "../passage-details-fields";

/** The draft's level, length and Topic, saved with one button. */
export function DraftDetailsForm({
  passageId,
  topics,
  level,
  length,
  topicId,
}: {
  passageId: string;
  topics: Topic[];
  level: Level;
  length: Length;
  topicId: string;
}) {
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await setPassageDetailsAction(passageId, formData);
        setDirty(false);
      } catch {
        setError("Không lưu được. Hãy thử lại.");
      }
    });
  }

  return (
    <form action={save} className="flex flex-col gap-3">
      <PassageDetailsFields
        topics={topics}
        level={level}
        length={length}
        topicId={topicId}
        disabled={pending}
        onChange={() => setDirty(true)}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          Lưu cấp độ, độ dài và chủ đề
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

/** Publishes the draft, or lists what still stops it being published. */
export function PublishButton({ passageId }: { passageId: string }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={pending}
        className="self-start"
        onClick={() =>
          startTransition(async () => {
            setReasons((await publishPassageAction(passageId)).reasons);
          })
        }
      >
        <Send />
        Đăng bài đọc
      </Button>
      {reasons.length > 0 && (
        <div role="alert" className="text-sm text-destructive">
          <p className="font-medium">Chưa đăng được:</p>
          <ul className="list-disc pl-5">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Deletes the draft once the Operator confirms. */
export function DeleteDraftButton({ passageId }: { passageId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button variant="destructive" className="self-start" />}
      >
        <Trash2 />
        Xoá bản nháp
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá bản nháp này?</AlertDialogTitle>
          <AlertDialogDescription>
            Bài đọc và mọi câu của nó sẽ bị xoá hẳn, không khôi phục được.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(() => deletePassageAction(passageId))
            }
          >
            Xoá
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
