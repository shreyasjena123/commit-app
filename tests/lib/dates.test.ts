import { describe, it, expect } from "vitest";
import {
  addDays,
  daysBetweenInclusive,
  isValidTimeZone,
  todayInTimeZone,
} from "@/lib/dates";

describe("isValidTimeZone", () => {
  it("accepts real IANA zones", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
  });

  it("rejects nonsense, empty strings and non-strings", () => {
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
    expect(isValidTimeZone(42)).toBe(false);
  });
});

describe("todayInTimeZone", () => {
  it("returns the UTC date for UTC", () => {
    // 2026-08-01T12:00Z is midday everywhere near the prime meridian.
    expect(todayInTimeZone("UTC", new Date("2026-08-01T12:00:00Z"))).toBe(
      "2026-08-01"
    );
  });

  it("still reports the previous day for a negative-offset zone late in the UTC day", () => {
    // 02:00 UTC on Aug 2 is 22:00 on Aug 1 in New York (UTC-4 in summer).
    expect(
      todayInTimeZone("America/New_York", new Date("2026-08-02T02:00:00Z"))
    ).toBe("2026-08-01");
  });

  it("already reports the next day for a positive-offset zone early in the UTC day", () => {
    // 22:00 UTC on Aug 1 is 07:00 on Aug 2 in Tokyo (UTC+9).
    expect(todayInTimeZone("Asia/Tokyo", new Date("2026-08-01T22:00:00Z"))).toBe(
      "2026-08-02"
    );
  });

  it("zero-pads single-digit months and days", () => {
    expect(todayInTimeZone("UTC", new Date("2026-01-05T12:00:00Z"))).toBe(
      "2026-01-05"
    );
  });

  it("falls back to UTC for an unrecognised timezone instead of throwing", () => {
    expect(
      todayInTimeZone("Not/AZone", new Date("2026-08-01T12:00:00Z"))
    ).toBe("2026-08-01");
  });
});

describe("addDays", () => {
  it("adds days within a month", () => {
    expect(addDays("2026-08-01", 29)).toBe("2026-08-30");
  });

  it("rolls over month and year boundaries", () => {
    expect(addDays("2026-08-31", 1)).toBe("2026-09-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("handles leap days", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("supports zero and negative offsets", () => {
    expect(addDays("2026-08-01", 0)).toBe("2026-08-01");
    expect(addDays("2026-08-01", -1)).toBe("2026-07-31");
  });

  it("is unaffected by DST transitions", () => {
    // US DST ends 2026-11-01; a naive local-time implementation drifts here.
    expect(addDays("2026-10-31", 2)).toBe("2026-11-02");
  });
});

describe("daysBetweenInclusive", () => {
  it("counts a single day as 1", () => {
    expect(daysBetweenInclusive("2026-08-01", "2026-08-01")).toBe(1);
  });

  it("counts a 30-day window as 30", () => {
    expect(daysBetweenInclusive("2026-08-01", "2026-08-30")).toBe(30);
  });

  it("spans month boundaries", () => {
    expect(daysBetweenInclusive("2026-08-30", "2026-09-02")).toBe(4);
  });
});
