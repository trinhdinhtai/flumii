"use client";

import { useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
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
          Lưu trình độ, độ dài và chủ đề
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
    <ResponsiveDialog alert>
      <ResponsiveDialogTrigger
        render={<Button variant="destructive" className="self-start" />}
      >
        <Trash2 />
        Xoá bản nháp
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Xoá bản nháp này?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Bài đọc và mọi câu của nó sẽ bị xoá hẳn, không khôi phục được.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(() => deletePassageAction(passageId))
            }
          >
            Xoá
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
