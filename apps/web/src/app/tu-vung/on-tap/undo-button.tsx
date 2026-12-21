"use client";

import { useEffect, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { undoAction } from "./actions";
import { useRoundXp } from "./round-xp";

/** Takes back the latest Rating; Ctrl+Z or ⌘Z on desktop. */
export function UndoButton() {
  const [pending, startTransition] = useTransition();
  const round = useRoundXp();

  function undo() {
    if (pending) return;
    startTransition(async () => {
      if (await undoAction()) round.undone();
    });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.shiftKey || event.altKey) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Hoàn tác lượt chấm vừa rồi"
            aria-keyshortcuts="Control+Z"
            disabled={pending}
            onClick={undo}
            className="-mr-2"
          />
        }
      >
        <Undo2 />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Hoàn tác
        <KbdGroup aria-hidden className="pointer-coarse:hidden">
          <Kbd>Ctrl</Kbd>
          <Kbd>Z</Kbd>
        </KbdGroup>
      </TooltipContent>
    </Tooltip>
  );
}
