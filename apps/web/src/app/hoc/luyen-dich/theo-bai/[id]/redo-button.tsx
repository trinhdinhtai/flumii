"use client";

import { useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Direction } from "@flumii/core";
import { redoPassageAction } from "../../actions";
import { useRunXp } from "./run-xp";

/** Starts the Passage over from its first Sentence. */
export function RedoButton({
  passageId,
  direction,
}: {
  passageId: string;
  direction: Direction;
}) {
  const [pending, startTransition] = useTransition();
  const { setXp } = useRunXp();
  return (
    <Button
      variant="outline"
      className="h-11"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await redoPassageAction(passageId, direction);
          setXp(0);
        })
      }
    >
      <RotateCcw />
      Làm lại
    </Button>
  );
}
