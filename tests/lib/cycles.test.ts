import { describe, it, expect } from "vitest";
import {
  daysRemaining,
  isTargetMet,
  isTargetReachable,
  resolveCycleStatus,
  type CycleState,
} from "@/lib/cycles";

describe("daysRemaining", () => {
  it("counts today as a remaining day", () => {
    expect(daysRemaining("2026-08-10", "2026-08-10")).toBe(1);
  });

  it("counts inclusively across a range", () => {
    expect(daysRemaining("2026-08-10", "2026-08-01")).toBe(10);
  });

  it("returns 0 once the end date has passed", () => {
    expect(daysRemaining("2026-08-01", "2026-08-10")).toBe(0);
  });
});

describe("isTargetMet", () => {
  it("is true when check-ins meet or exceed the target", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 15,
    };
    expect(isTargetMet(cycle)).toBe(true);
  });

  it("is false when check-ins are below target", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 14,
    };
    expect(isTargetMet(cycle)).toBe(false);
  });
});

describe("isTargetReachable", () => {
  it("is true when enough days remain to hit the target", () => {
    // 5 more needed, 5 days left (today counts).
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 10,
    };
    expect(isTargetReachable(cycle, "2026-08-26")).toBe(true);
  });

  it("is false when fewer days remain than check-ins needed", () => {
    // 5 more needed, only 3 days left.
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 10,
    };
    expect(isTargetReachable(cycle, "2026-08-28")).toBe(false);
  });

  it("is true when the target is already met", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 15,
    };
    expect(isTargetReachable(cycle, "2026-08-30")).toBe(true);
  });
});

describe("resolveCycleStatus", () => {
  const base: CycleState = {
    startDate: "2026-08-01",
    endDate: "2026-08-30",
    targetCheckins: 15,
    currentCheckins: 0,
  };

  it("is succeeded when target is met", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 15 }, "2026-08-15")
    ).toBe("succeeded");
  });

  it("is failed when target is unreachable", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 10 }, "2026-08-28")
    ).toBe("failed");
  });

  it("is active when target is not yet met but still reachable", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 5 }, "2026-08-10")
    ).toBe("active");
  });
});
