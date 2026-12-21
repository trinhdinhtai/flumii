const relative = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });

/** How long before `now` `then` was, such as "2 giờ trước" or "hôm qua". */
export function timeAgo(then: Date, now: Date) {
  const minutes = Math.round((then.getTime() - now.getTime()) / 60_000);
  if (minutes > -1) return "Vừa xong";
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (days > -30) return relative.format(days, "day");
  return relative.format(Math.round(days / 30), "month");
}
