"use client";

import { useState, useTransition } from "react";
import { UserMinus } from "lucide-react";
import { removeFriendAction } from "@/app/(khung)/ban-be/actions";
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

/**
 * Huỷ kết bạn: ends the Learner's Friendship with `learnerId` once they
 * confirm it in a dialog. The friend is not told.
 */
export function UnfriendButton({
  learnerId,
  name,
  size = "default",
}: {
  learnerId: string;
  /** The friend's name, as the dialog and screen readers say it. */
  name: string;
  size?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <ResponsiveDialog
      alert
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <ResponsiveDialogTrigger
        render={<Button size={size} variant="outline" aria-label={`Huỷ kết bạn với ${name}`} />}
      >
        <UserMinus aria-hidden />
        Huỷ kết bạn
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Huỷ kết bạn với {name}?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Hai bạn sẽ không còn là bạn bè. {name} sẽ không được báo, và hai bạn có thể
            kết bạn lại bất cứ lúc nào.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose disabled={pending} render={<Button variant="outline" />}>
            Thôi
          </ResponsiveDialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await removeFriendAction(learnerId);
                setError(result.error);
                if (!result.error) setOpen(false);
              })
            }
          >
            {pending ? "Đang huỷ…" : "Huỷ kết bạn"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
