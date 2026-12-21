import { describe, expect, it } from "vitest";
import { formatInterval } from "./interval";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

describe("formatInterval", () => {
  it.each([
    [30_000, "1 phút"],
    [minute, "1 phút"],
    [10 * minute, "10 phút"],
    [59 * minute, "59 phút"],
    [59.6 * minute, "1 giờ"],
    [hour, "1 giờ"],
    [23.6 * hour, "1 ngày"],
    [5.4 * hour, "5 giờ"],
    [day, "1 ngày"],
    [3 * day, "3 ngày"],
    [7 * day, "1 tuần"],
    [8 * day, "8 ngày"],
    [14 * day, "2 tuần"],
    [29 * day, "29 ngày"],
    [45 * day, "1,5 tháng"],
    [60 * day, "2 tháng"],
    [400 * day, "1,1 năm"],
  ])("shows %i ms as %s", (ms, text) => {
    expect(formatInterval(ms)).toBe(text);
  });
});
