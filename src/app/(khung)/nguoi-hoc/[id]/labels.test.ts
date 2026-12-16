import { describe, expect, it } from "vitest";
import { lastActiveLabel, studyTimeParts } from "./labels";

const tz = "Asia/Ho_Chi_Minh";
const now = new Date("2026-12-15T01:00:00Z"); // 08:00 on 15/12 in Hà Nội

describe("studyTimeParts", () => {
  it("splits seconds into hours and minutes, dropping the seconds", () => {
    expect(studyTimeParts(0)).toEqual({ hours: 0, minutes: 0 });
    expect(studyTimeParts(59)).toEqual({ hours: 0, minutes: 0 });
    expect(studyTimeParts(45 * 60 + 30)).toEqual({ hours: 0, minutes: 45 });
    expect(studyTimeParts(2 * 3600 + 15 * 60)).toEqual({ hours: 2, minutes: 15 });
  });
});

describe("lastActiveLabel", () => {
  it("says so when the Learner never studied", () => {
    expect(lastActiveLabel(null, now, tz)).toBe("Chưa học lần nào");
  });

  it("says it was just now within the minute", () => {
    expect(lastActiveLabel(new Date("2026-12-15T00:59:30Z"), now, tz)).toBe("Hoạt động vừa xong");
    expect(lastActiveLabel(now, now, tz)).toBe("Hoạt động vừa xong");
  });

  it("counts whole minutes within the hour", () => {
    expect(lastActiveLabel(new Date("2026-12-15T00:59:00Z"), now, tz)).toBe(
      "Hoạt động 1 phút trước",
    );
    expect(lastActiveLabel(new Date("2026-12-15T00:00:01Z"), now, tz)).toBe(
      "Hoạt động 59 phút trước",
    );
  });

  it("counts whole hours within the day", () => {
    expect(lastActiveLabel(new Date("2026-12-15T00:00:00Z"), now, tz)).toBe(
      "Hoạt động 1 giờ trước",
    );
    // 23:30 on 14/12 in Hà Nội: yesterday, yet under a day ago.
    expect(lastActiveLabel(new Date("2026-12-14T16:30:00Z"), now, tz)).toBe(
      "Hoạt động 8 giờ trước",
    );
    expect(lastActiveLabel(new Date("2026-12-14T01:00:01Z"), now, tz)).toBe(
      "Hoạt động 23 giờ trước",
    );
  });

  it("counts days in the timezone of the Learner looking once a day has passed", () => {
    // 07:30 on 14/12 in Hà Nội, still 13/12 in UTC.
    expect(lastActiveLabel(new Date("2026-12-14T00:30:00Z"), now, tz)).toBe("Hoạt động hôm qua");
    expect(lastActiveLabel(new Date("2026-12-12T03:00:00Z"), now, tz)).toBe(
      "Hoạt động 3 ngày trước",
    );
  });

  it("gives the date once it is more than a month ago", () => {
    expect(lastActiveLabel(new Date("2026-11-15T03:00:00Z"), now, tz)).toBe(
      "Hoạt động 30 ngày trước",
    );
    expect(lastActiveLabel(new Date("2026-11-14T03:00:00Z"), now, tz)).toBe(
      "Hoạt động lần cuối ngày 14/11/2026",
    );
  });
});
