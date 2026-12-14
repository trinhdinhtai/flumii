"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { dictationChoices, setDictationSetting, useDictationSetting, type DictationValue } from "./dictation-settings";
import { SONG_SPEEDS, songSpeed } from "./song-clip";

const speedItem = (value: DictationValue<"speed">) => ({ value, label: `${value.toLocaleString("vi-VN")}×` });
const SPEEDS = dictationChoices("speed").map(speedItem);
/** Only the speeds YouTube's player plays a song at. */
const SONG_SPEED_ITEMS = SPEEDS.filter(({ value }) => (SONG_SPEEDS as readonly number[]).includes(value));
const AUTO_REPEATS = dictationChoices("auto-repeats").map((value) => ({ value, label: `${value} lần` }));

/**
 * How the Learner hears a line: how fast, and how often it plays again by
 * itself; and whether a mistake shows its right words at once. One under
 * another, as the settings of the player hold them. A song offers only the
 * speeds YouTube plays at, showing the one nearest the Learner's choice.
 */
export function ListeningSettings({
  song,
  onAutoRepeats,
  onRevealNow,
}: {
  song: boolean;
  onAutoRepeats: (count: DictationValue<"auto-repeats">) => void;
  onRevealNow: (on: boolean) => void;
}) {
  const revealNowId = useId();
  const speed = useDictationSetting("speed");
  return (
    <div className="flex flex-col gap-3">
      <Choice
        label="Tốc độ"
        items={song ? SONG_SPEED_ITEMS : SPEEDS}
        value={song ? (songSpeed(speed) as DictationValue<"speed">) : speed}
        onChoose={(speed) => setDictationSetting("speed", speed)}
      />
      <Choice
        label="Tự phát lại"
        items={AUTO_REPEATS}
        value={useDictationSetting("auto-repeats")}
        onChoose={onAutoRepeats}
      />
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={revealNowId} className="font-normal text-muted-foreground">
          Hiện đáp án ngay khi sai
        </Label>
        <Switch id={revealNowId} checked={useDictationSetting("reveal-now")} onCheckedChange={onRevealNow} />
      </div>
    </div>
  );
}

function Choice<Value extends number>({
  label,
  items,
  value,
  onChoose,
}: {
  label: string;
  items: { value: Value; label: string }[];
  value: Value;
  onChoose: (value: Value) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <Select items={items} value={value} onValueChange={(chosen) => chosen !== null && onChoose(chosen)}>
        <SelectTrigger id={id} className="min-w-17 sm:min-w-20 pointer-coarse:data-[size=default]:h-11">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} className="pointer-coarse:min-h-11">
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
