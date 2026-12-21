"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setSoundOn, useSoundOn } from "@/components/sound-setting";

/** Turns the app's sounds on or off, kept in this browser. */
export function SoundSetting() {
  const on = useSoundOn();

  function choose(value: string[]) {
    const next = value[0];
    if (next === "bat") setSoundOn(true);
    else if (next === "tat") setSoundOn(false);
  }

  return (
    <ToggleGroup
      variant="outline"
      aria-label="Âm thanh"
      value={[on ? "bat" : "tat"]}
      onValueChange={choose}
    >
      <ToggleGroupItem value="bat" className="px-4">
        Bật
      </ToggleGroupItem>
      <ToggleGroupItem value="tat" className="px-4">
        Tắt
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
