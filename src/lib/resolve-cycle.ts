import { resolveCycleStatus, type CycleState } from "@/lib/cycles";
import type { CycleRow, CycleStatus } from "@/types/db";

export interface ChargeStakeParams {
  cycleId: string;
  userId: string;
  paymentMethodId: string;
  amountCents: number;
}

export interface ResolveCycleDeps {
  countCheckins: (cycleId: string) => Promise<number>;
  /**
   * Conditionally moves the cycle out of 'active'. Returns true only if this
   * caller won the transition; false means a concurrent invocation already
   * claimed the cycle and this one must not charge.
   */
  updateCycleStatus: (cycleId: string, status: CycleStatus) => Promise<boolean>;
  chargeStake: (params: ChargeStakeParams) => Promise<void>;
}

/**
 * "already_resolved" means a concurrent invocation claimed the cycle first, so
 * this invocation did nothing — in particular, it did not charge.
 */
export type ResolveCycleOutcome = CycleStatus | "already_resolved";

export async function resolveCycle(
  deps: ResolveCycleDeps,
  cycle: CycleRow,
  today: string
): Promise<ResolveCycleOutcome> {
  if (cycle.status !== "active") {
    return cycle.status;
  }

  const currentCheckins = await deps.countCheckins(cycle.id);
  const state: CycleState = {
    startDate: cycle.start_date,
    endDate: cycle.end_date,
    targetCheckins: cycle.target_checkins,
    currentCheckins,
  };

  const resolution = resolveCycleStatus(state, today);

  if (resolution === "active") {
    return "active";
  }

  // The status change doubles as a lock: only the invocation that actually
  // flips the row out of 'active' is allowed to charge the stake. Without this,
  // two overlapping cron runs could both charge the same cycle.
  const claimed = await deps.updateCycleStatus(cycle.id, resolution);
  if (!claimed) {
    return "already_resolved";
  }

  if (resolution === "failed") {
    await deps.chargeStake({
      cycleId: cycle.id,
      userId: cycle.user_id,
      paymentMethodId: cycle.stripe_payment_method_id!,
      amountCents: cycle.stake_cents,
    });
  }

  return resolution;
}
