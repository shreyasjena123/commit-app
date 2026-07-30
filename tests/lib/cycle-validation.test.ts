import { describe, it, expect } from "vitest";
import { MAX_STAKE_CENTS, validateCycleInput } from "@/lib/cycle-validation";

// Fixed "now": midday UTC on 2026-08-01, which is also 2026-08-01 in New York.
const NOW = new Date("2026-08-01T12:00:00Z");

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    zoneId: "zone-1",
    stakeCents: 5000,
    startDate: "2026-08-01",
    endDate: "2026-08-30",
    targetCheckins: 15,
    timezone: "America/New_York",
    stripeSetupIntentId: "seti_1",
    stripePaymentMethodId: "pm_1",
    ...overrides,
  };
}

describe("validateCycleInput", () => {
  it("accepts a well-formed body and normalises the timezone", () => {
    const result = validateCycleInput(validBody(), NOW);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.timezone).toBe("America/New_York");
      expect(result.value.zoneId).toBe("zone-1");
      expect(result.value.targetCheckins).toBe(15);
    }
  });

  it("falls back to UTC for a missing or bogus timezone", () => {
    const result = validateCycleInput(validBody({ timezone: "Mars/Olympus" }), NOW);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.timezone).toBe("UTC");
  });

  it("rejects a non-object body", () => {
    expect(validateCycleInput(null, NOW).ok).toBe(false);
    expect(validateCycleInput("nope", NOW).ok).toBe(false);
  });

  it("requires a zone", () => {
    const result = validateCycleInput(validBody({ zoneId: "" }), NOW);
    expect(result).toEqual({ ok: false, error: "A zone is required." });
  });

  it("rejects a non-positive or fractional stake", () => {
    expect(validateCycleInput(validBody({ stakeCents: 0 }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ stakeCents: -100 }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ stakeCents: 12.5 }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ stakeCents: "5000" }), NOW).ok).toBe(false);
  });

  it("caps the stake at the sanity limit", () => {
    expect(validateCycleInput(validBody({ stakeCents: MAX_STAKE_CENTS }), NOW).ok).toBe(
      true
    );

    const result = validateCycleInput(
      validBody({ stakeCents: MAX_STAKE_CENTS + 1 }),
      NOW
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("$10,000");
  });

  it("rejects a non-positive or fractional target", () => {
    expect(validateCycleInput(validBody({ targetCheckins: 0 }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ targetCheckins: 2.5 }), NOW).ok).toBe(false);
  });

  it("rejects malformed and impossible dates", () => {
    expect(validateCycleInput(validBody({ startDate: "08/01/2026" }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ startDate: "2026-2-01" }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ startDate: "2026-02-31" }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ endDate: 20260830 }), NOW).ok).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    const result = validateCycleInput(
      validBody({ startDate: "2026-08-10", endDate: "2026-08-09" }),
      NOW
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("end date");
  });

  it("allows a single-day commitment", () => {
    const result = validateCycleInput(
      validBody({ startDate: "2026-08-01", endDate: "2026-08-01", targetCheckins: 1 }),
      NOW
    );
    expect(result.ok).toBe(true);
  });

  it("rejects a start date in the past but allows today", () => {
    expect(validateCycleInput(validBody({ startDate: "2026-07-31" }), NOW).ok).toBe(false);
    expect(validateCycleInput(validBody({ startDate: "2026-08-01" }), NOW).ok).toBe(true);
    expect(
      validateCycleInput(validBody({ startDate: "2026-08-05" }), NOW).ok
    ).toBe(true);
  });

  it("judges 'the past' in the user's own timezone", () => {
    // 02:00 UTC on Aug 2 is still Aug 1 in New York, so an Aug 1 start is today.
    const lateUtc = new Date("2026-08-02T02:00:00Z");
    expect(validateCycleInput(validBody({ startDate: "2026-08-01" }), lateUtc).ok).toBe(
      true
    );
    // ...but it is already Aug 2 in Tokyo, so the same start date is in the past.
    expect(
      validateCycleInput(
        validBody({ startDate: "2026-08-01", timezone: "Asia/Tokyo" }),
        lateUtc
      ).ok
    ).toBe(false);
  });

  it("rejects a target that exceeds the number of days in the window", () => {
    // 2026-08-01..2026-08-10 is 10 days, so 11 check-ins is impossible.
    const result = validateCycleInput(
      validBody({ startDate: "2026-08-01", endDate: "2026-08-10", targetCheckins: 11 }),
      NOW
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("10-day window");
    }
  });

  it("allows a target exactly equal to the number of days", () => {
    const result = validateCycleInput(
      validBody({ startDate: "2026-08-01", endDate: "2026-08-10", targetCheckins: 10 }),
      NOW
    );
    expect(result.ok).toBe(true);
  });

  it("requires a payment method", () => {
    const result = validateCycleInput(validBody({ stripePaymentMethodId: "" }), NOW);
    expect(result).toEqual({
      ok: false,
      error: "A saved card is required to start a cycle",
    });
  });
});
