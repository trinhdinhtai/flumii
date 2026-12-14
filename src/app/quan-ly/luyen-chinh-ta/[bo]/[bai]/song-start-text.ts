/** A start as the Operator reads it: minutes, seconds and tenths, "1:24,2". */
export function formatStart(ms: number): string {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, "0")},${tenths % 10}`;
}

const START = /^(?:(\d+):)?(\d+)(?:[.,](\d{1,3}))?$/;

/**
 * A start the Operator types, in milliseconds: "1:24,2", "1:24.2", "84,2"
 * or "84". Null for a blank box, which clears the start; undefined when
 * it cannot be read, as with seconds past 59 after the minutes.
 */
export function parseStart(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = START.exec(trimmed);
  if (!match) return undefined;
  const [, minutes, seconds, fraction = ""] = match;
  if (minutes !== undefined && Number(seconds) > 59) return undefined;
  const ms = Number(fraction.padEnd(3, "0"));
  return (Number(minutes ?? 0) * 60 + Number(seconds)) * 1000 + ms;
}
