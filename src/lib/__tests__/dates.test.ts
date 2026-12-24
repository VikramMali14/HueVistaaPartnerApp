import { setLanguage } from "@/i18n";

import { calendarDaysUntil, daysUntil, formatDate, formatDay, formatServerDate, formatServerDateTime, istHour, serverMoment } from "../dates";

describe("dates", () => {
  it("prints dates in India's time zone, whatever the phone's", () => {
    expect(formatDate("2026-10-05T20:00:00Z")).toBe("6\u00a0Oct 2026");
    expect(formatDate("2026-10-05T10:00:00Z")).toBe("5\u00a0Oct 2026");
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not a date")).toBe("—");
  });

  // "Take them by 20" at the end of a line, "Jan 2027" on the next: the day keeps its month.
  it("never lets a line break between a day and its month", () => {
    expect([formatDate("2027-01-20T10:00:00Z"), formatDay("2026-12-22"), formatServerDate("2027-01-20T10:00:00"), formatServerDateTime("2027-01-20T10:00:00")]).toEqual([
      "20\u00a0Jan 2027",
      "Tue, 22\u00a0Dec",
      "20\u00a0Jan 2027",
      "20\u00a0Jan, 10:00 am",
    ]);
  });

  it("reads the hour in India", () => {
    expect(istHour(Date.parse("2026-10-05T03:00:00Z"))).toBe(8);
  });


  // The painter's server sends India's wall-clock time with no zone, sometimes to the microsecond.
  it("reads a zone-less server time as India's", () => {
    expect(serverMoment("2026-10-05T10:00:00")).toBe(Date.parse("2026-10-05T04:30:00Z"));
    expect(serverMoment("2026-10-05T10:00:00.123456")).toBe(Date.parse("2026-10-05T04:30:00.123Z"));
    expect(serverMoment("2026-10-05T10:00:00Z")).toBe(Date.parse("2026-10-05T10:00:00Z"));
    expect(serverMoment("2026-10-05T10:00:00+05:30")).toBe(Date.parse("2026-10-05T04:30:00Z"));
    expect(serverMoment(null)).toBeNaN();
  });

  it("prints a server time as India reads it", () => {
    expect(formatServerDate("2026-03-14T23:30:00")).toBe("14\u00a0Mar 2026");
    expect(formatServerDateTime("2026-03-14T16:20:00")).toBe("14\u00a0Mar, 4:20 pm");
    expect(formatServerDateTime("2026-03-14T00:05:00")).toBe("14\u00a0Mar, 12:05 am");
    expect(formatServerDate(undefined)).toBe("—");
  });

  // Hindi puts the part of the day first, and noon is afternoon: never "12:05 शाम".
  it("says the time of day in Hindi as people say it", () => {
    setLanguage("hi");
    const said = ["00:05", "04:00", "09:12", "12:05", "15:59", "16:20", "19:59", "20:00"].map((time) => formatServerDateTime(`2026-03-14T${time}:00`).replace("14\u00a0मार्च, ", ""));
    setLanguage("en");
    expect(said).toEqual(["रात 12:05", "सुबह 4:00", "सुबह 9:12", "दोपहर 12:05", "दोपहर 3:59", "शाम 4:20", "शाम 7:59", "रात 8:00"]);
  });

  it("counts days left rounded up, and never below none", () => {
    const now = Date.parse("2026-10-05T04:30:00Z"); // 10:00 in India
    expect(daysUntil("2026-10-08T10:00:00", now)).toBe(3);
    expect(daysUntil("2026-10-08T09:00:00", now)).toBe(3);
    expect(daysUntil("2026-10-05T11:00:00", now)).toBe(1);
    expect(daysUntil("2026-10-01T10:00:00", now)).toBe(0);
    expect(daysUntil("", now)).toBeNull();
  });

  // An hour left tonight is "today", not the "1 day" daysUntil rounds it up to.
  it("counts days by India's date for today and tomorrow", () => {
    const now = Date.parse("2026-10-05T15:30:00Z"); // 21:00 in India
    expect(calendarDaysUntil("2026-10-05T22:00:00", now)).toBe(0);
    expect(calendarDaysUntil("2026-10-06T00:30:00", now)).toBe(1);
    expect(calendarDaysUntil("2026-10-08T09:00:00", now)).toBe(3);
    expect(calendarDaysUntil("2026-10-04T09:00:00", now)).toBe(0);
    expect(calendarDaysUntil(null, now)).toBeNull();
  });
});
