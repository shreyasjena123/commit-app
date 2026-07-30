import {
  DEFAULT_TIME_ZONE,
  daysBetweenInclusive,
  isValidTimeZone,
  todayInTimeZone,
} from "@/lib/dates";

/**
 * Placeholder sanity limit on the stake: $10,000. There is no product decision
 * behind this number yet — it exists so a typo or a hostile client cannot
 * queue up an unbounded off-session charge against a saved card. Revisit when
 * real stake limits are designed.
 */
export const MAX_STAKE_CENTS = 1_000_000;

export interface ValidatedCycleInput {
  zoneId: string;
  stakeCents: number;
  startDate: string;
  endDate: string;
  targetCheckins: number;
  timezone: string;
  stripeSetupIntentId: string;
  stripePaymentMethodId: string;
}

export type CycleValidationResult =
  | { ok: true; value: ValidatedCycleInput }
  | { ok: false; error: string };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  // Rejects things like 2026-02-31, which Date happily rolls over.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validates a cycle-creation request body. Everything here is client-supplied,
 * so nothing is trusted: without these checks a caller could commit to more
 * check-ins than there are days in the window, backdate the window, or set an
 * arbitrarily large stake.
 *
 * Zone *ownership* is deliberately not checked here — it needs a database
 * round-trip and is enforced by the route.
 */
export function validateCycleInput(
  body: unknown,
  now: Date = new Date()
): CycleValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid request body" };
  }

  const {
    zoneId,
    stakeCents,
    startDate,
    endDate,
    targetCheckins,
    timezone,
    stripeSetupIntentId,
    stripePaymentMethodId,
  } = body as Record<string, unknown>;

  if (!isNonEmptyString(zoneId)) {
    return { ok: false, error: "A zone is required." };
  }

  if (!isPositiveInteger(stakeCents)) {
    return { ok: false, error: "Stake must be a whole number of cents above zero." };
  }

  if (stakeCents > MAX_STAKE_CENTS) {
    return {
      ok: false,
      error: `Stake cannot exceed $${(MAX_STAKE_CENTS / 100).toLocaleString("en-US")}.`,
    };
  }

  if (!isPositiveInteger(targetCheckins)) {
    return { ok: false, error: "Target check-ins must be a whole number above zero." };
  }

  if (!isDateString(startDate) || !isDateString(endDate)) {
    return { ok: false, error: "Start and end dates must be valid YYYY-MM-DD dates." };
  }

  // The database's own CHECK allows end_date >= start_date, so a single-day
  // commitment stays legal; only an end before the start is rejected.
  if (endDate < startDate) {
    return { ok: false, error: "The end date must not be before the start date." };
  }

  const resolvedTimeZone = isValidTimeZone(timezone) ? timezone : DEFAULT_TIME_ZONE;
  const today = todayInTimeZone(resolvedTimeZone, now);

  if (startDate < today) {
    return { ok: false, error: "A commitment cannot start in the past." };
  }

  const availableDays = daysBetweenInclusive(startDate, endDate);
  if (targetCheckins > availableDays) {
    return {
      ok: false,
      error:
        `You can check in at most once per day, so ${targetCheckins} check-ins ` +
        `is impossible in a ${availableDays}-day window.`,
    };
  }

  if (!isNonEmptyString(stripePaymentMethodId)) {
    return { ok: false, error: "A saved card is required to start a cycle" };
  }

  return {
    ok: true,
    value: {
      zoneId,
      stakeCents,
      startDate,
      endDate,
      targetCheckins,
      timezone: resolvedTimeZone,
      stripeSetupIntentId: isNonEmptyString(stripeSetupIntentId) ? stripeSetupIntentId : "",
      stripePaymentMethodId,
    },
  };
}
