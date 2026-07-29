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
  updateCycleStatus: (cycleId: string, status: CycleStatus) => Promise<void>;
  chargeStake: (params: ChargeStakeParams) => Promise<void>;
}

export async function resolveCycle(
  deps: ResolveCycleDeps,
  cycle: CycleRow,
  today: string
): Promise<CycleStatus> {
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

  await deps.updateCycleStatus(cycle.id, resolution);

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
