const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const month = 30 * day;
const year = 365 * day;

/** One decimal place at most, with a Vietnamese decimal comma. */
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** A wait until the next review as a Learner reads it: "10 phút", "3 ngày". */
export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / minute));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(ms / hour);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(ms / day);
  // Whole weeks read as weeks: "1 tuần", not "7 ngày".
  if (days < 30 && days % 7 === 0) return `${days / 7} tuần`;
  if (days < 30) return `${days} ngày`;
  if (ms < year) return `${decimal.format(ms / month)} tháng`;
  return `${decimal.format(ms / year)} năm`;
}
