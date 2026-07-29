import { describe, it, expect, vi } from "vitest";
import { resolveCycle, type ResolveCycleDeps } from "@/lib/resolve-cycle";
import type { CycleRow } from "@/types/db";

function baseCycle(overrides: Partial<CycleRow> = {}): CycleRow {
  return {
    id: "cycle-1",
    user_id: "user-1",
    zone_id: "zone-1",
    stake_cents: 5000,
    start_date: "2026-08-01",
    end_date: "2026-08-30",
    target_checkins: 15,
    status: "active",
    timezone: "America/New_York",
    stripe_setup_intent_id: "seti_1",
    stripe_payment_method_id: "pm_1",
    created_at: "2026-08-01T00:00:00Z",
    ...overrides,
  };
}

function fakeDeps(currentCheckins: number, claimed = true): ResolveCycleDeps {
  return {
    countCheckins: vi.fn().mockResolvedValue(currentCheckins),
    updateCycleStatus: vi.fn().mockResolvedValue(claimed),
    chargeStake: vi.fn().mockResolvedValue(undefined),
  };
}

describe("resolveCycle", () => {
  it("marks a cycle succeeded and never charges when target is met", async () => {
    const deps = fakeDeps(15);
    const status = await resolveCycle(deps, baseCycle(), "2026-08-15");

    expect(status).toBe("succeeded");
    expect(deps.updateCycleStatus).toHaveBeenCalledWith("cycle-1", "succeeded");
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("marks a cycle failed and charges once when target becomes unreachable", async () => {
    const deps = fakeDeps(10); // needs 5 more, only 3 days left
    const status = await resolveCycle(deps, baseCycle(), "2026-08-28");

    expect(status).toBe("failed");
    expect(deps.updateCycleStatus).toHaveBeenCalledWith("cycle-1", "failed");
    expect(deps.chargeStake).toHaveBeenCalledWith(
      expect.objectContaining({
        cycleId: "cycle-1",
        userId: "user-1",
        paymentMethodId: "pm_1",
        amountCents: 5000,
      })
    );
  });

  it("leaves an on-track cycle active and does not charge", async () => {
    const deps = fakeDeps(5);
    const status = await resolveCycle(deps, baseCycle(), "2026-08-10");

    expect(status).toBe("active");
    expect(deps.updateCycleStatus).not.toHaveBeenCalled();
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("does not charge when a concurrent invocation already claimed the cycle", async () => {
    const deps = fakeDeps(10, false); // would fail, but the claim is lost
    const status = await resolveCycle(deps, baseCycle(), "2026-08-28");

    expect(status).toBe("already_resolved");
    expect(deps.updateCycleStatus).toHaveBeenCalledWith("cycle-1", "failed");
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("does not report success when a concurrent invocation claimed a succeeding cycle", async () => {
    const deps = fakeDeps(15, false);
    const status = await resolveCycle(deps, baseCycle(), "2026-08-15");

    expect(status).toBe("already_resolved");
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("skips cycles that are already resolved", async () => {
    const deps = fakeDeps(10);
    const status = await resolveCycle(deps, baseCycle({ status: "succeeded" }), "2026-08-28");

    expect(status).toBe("succeeded");
    expect(deps.countCheckins).not.toHaveBeenCalled();
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });
});
