"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const CHOICES = [
  { value: "light", label: "Sáng", Icon: SunIcon },
  { value: "dark", label: "Tối", Icon: MoonIcon },
  { value: "system", label: "Theo thiết bị", Icon: MonitorIcon },
] as const;

type Theme = (typeof CHOICES)[number]["value"];
const isTheme = (value: unknown): value is Theme =>
  CHOICES.some((choice) => choice.value === value);

// Whether this render runs in the browser: a store that never changes, read
// as false on the server and true on the client.
const subscribeNever = () => () => {};

/** Sáng, Tối or Theo thiết bị, kept in this browser and applied at once. */
export function ThemeSetting() {
  const { theme, setTheme } = useTheme();
  // The saved choice is only known in the browser: until then, show none
  // picked rather than a wrong one.
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);

  function choose(value: string[]) {
    const next = value[0];
    if (isTheme(next) && next !== theme) setTheme(next);
  }

  return (
    <ToggleGroup
      variant="outline"
      aria-label="Giao diện"
      value={hydrated && isTheme(theme) ? [theme] : []}
      onValueChange={choose}
    >
      {CHOICES.map(({ value, label, Icon }) => (
        <ToggleGroupItem key={value} value={value} className="px-3">
          <Icon aria-hidden />
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
