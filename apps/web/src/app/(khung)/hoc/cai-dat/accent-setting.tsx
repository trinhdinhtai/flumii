"use client";

import { useOptimistic, useTransition } from "react";
import type { Accent } from "@flumii/core";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setAccentAction } from "./actions";

/** Chooses Anh-Anh or Anh-Mỹ IPA and audio, saved as soon as it is picked. */
export function AccentSetting({ accent }: { accent: Accent }) {
  const [shown, setShown] = useOptimistic(accent);
  const [, startTransition] = useTransition();

  function choose(value: string[]) {
    const next = value[0];
    if ((next !== "uk" && next !== "us") || next === shown) return;
    startTransition(async () => {
      setShown(next);
      await setAccentAction(next);
    });
  }

  return (
    <ToggleGroup variant="outline" aria-label="Giọng đọc" value={[shown]} onValueChange={choose}>
      <ToggleGroupItem value="uk" className="px-4">
        Anh-Anh
      </ToggleGroupItem>
      <ToggleGroupItem value="us" className="px-4">
        Anh-Mỹ
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
