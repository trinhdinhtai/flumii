import { addDays, localDate } from "@/core/time";

/** Study Time as whole hours and the minutes left over. */
export function studyTimeParts(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/**
 * When a Learner last studied: "Hoạt động vừa xong", "… 5 phút trước" and
 * "… 3 giờ trước" within a day, then "… hôm qua", "… 3 ngày trước", and a
 * date after a month. Days are counted in `timeZone`, the timezone of the
 * Learner looking.
 */
export function lastActiveLabel(lastActiveAt: Date | null, now: Date, timeZone: string) {
  if (!lastActiveAt) return "Chưa học lần nào";
  const minutes = Math.floor((now.getTime() - lastActiveAt.getTime()) / 60_000);
  if (minutes < 1) return "Hoạt động vừa xong";
  if (minutes < 60) return `Hoạt động ${minutes} phút trước`;
  if (minutes < 24 * 60) return `Hoạt động ${Math.floor(minutes / 60)} giờ trước`;
  const today = localDate(now, timeZone);
  const day = localDate(lastActiveAt, timeZone);
  if (day === addDays(today, -1)) return "Hoạt động hôm qua";
  for (let days = 2; days <= 30; days++) {
    if (day === addDays(today, -days)) return `Hoạt động ${days} ngày trước`;
  }
  const date = new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(lastActiveAt);
  return `Hoạt động lần cuối ngày ${date}`;
}
