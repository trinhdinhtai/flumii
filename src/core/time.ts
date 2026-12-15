/** The calendar date and wall-clock time `date` shows in `timeZone`. */
function wallClock(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );
  return parts as Record<"year" | "month" | "day" | "hour" | "minute" | "second", number>;
}

/** How far `timeZone` is ahead of UTC at `date`, in milliseconds. */
function offset(date: Date, timeZone: string) {
  const w = wallClock(date, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The instant local midnight starts the given date in `timeZone`. */
function localMidnight(year: number, month: number, day: number, timeZone: string) {
  const utcMidnight = Date.UTC(year, month - 1, day);
  const guess = utcMidnight - offset(new Date(utcMidnight), timeZone);
  // Correct for an offset change (daylight saving) between the two instants.
  return new Date(utcMidnight - offset(new Date(guess), timeZone));
}

/** When the day containing `date` starts in `timeZone`. */
export function startOfDay(date: Date, timeZone: string): Date {
  const { year, month, day } = wallClock(date, timeZone);
  return localMidnight(year, month, day, timeZone);
}

/** When the day after the one containing `date` starts in `timeZone`. */
export function startOfNextDay(date: Date, timeZone: string): Date {
  const { year, month, day } = wallClock(date, timeZone);
  return localMidnight(year, month, day + 1, timeZone);
}

/** When the week containing `date` starts in `timeZone`: 0:00 on its Monday. */
export function startOfWeek(date: Date, timeZone: string): Date {
  const today = localDate(date, timeZone);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  return startOfLocalDate(addDays(today, -((weekday + 6) % 7)), timeZone);
}

/** The calendar date `date` falls on in `timeZone`, as `YYYY-MM-DD`. */
export function localDate(date: Date, timeZone: string): string {
  const { year, month, day } = wallClock(date, timeZone);
  return isoDate(Date.UTC(year, month - 1, day));
}

/** The calendar date `days` days after `day`, both as `YYYY-MM-DD`. */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return isoDate(Date.UTC(year, month - 1, date + days));
}

function isoDate(utcMidnight: number) {
  return new Date(utcMidnight).toISOString().slice(0, 10);
}

/** When the calendar date `day` (as `YYYY-MM-DD`) starts in `timeZone`. */
export function startOfLocalDate(day: string, timeZone: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return localMidnight(year, month, date, timeZone);
}
