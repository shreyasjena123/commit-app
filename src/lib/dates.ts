/**
 * Calendar-day helpers.
 *
 * A cycle's "day" is a calendar day in the user's own timezone, not UTC.
 * Deriving it from `new Date().toISOString().slice(0, 10)` double-counts or
 * drops a day for anyone not on UTC: an evening check-in in New York lands on
 * the next UTC date, and a morning check-in in Tokyo lands on the previous one.
 *
 * Every cycle stores the user's IANA timezone (captured client-side at cycle
 * creation), and both the check-in route and the resolution cron derive `day`
 * from it server-side.
 */

export const DEFAULT_TIME_ZONE = "UTC";

/** True if the string is an IANA timezone this runtime understands. */
export function isValidTimeZone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== "string" || timeZone.length === 0) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The calendar date (YYYY-MM-DD) at `instant` as seen in `timeZone`.
 * Falls back to UTC for an unrecognised timezone rather than throwing — a bad
 * stored value must never take down a check-in.
 */
export function todayInTimeZone(
  timeZone: string,
  instant: Date = new Date()
): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Adds whole days to a YYYY-MM-DD date string, returning YYYY-MM-DD.
 * Pure calendar arithmetic performed at UTC midnight, so it is unaffected by
 * DST transitions in any particular zone.
 */
export function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/** Inclusive count of calendar days between two YYYY-MM-DD dates. */
export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
}
