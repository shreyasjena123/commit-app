export interface CycleState {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetCheckins: number;
  currentCheckins: number;
}

export type CycleResolution = "active" | "succeeded" | "failed";

function parseUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function daysRemaining(endDate: string, today: string): number {
  const end = parseUtcDate(endDate);
  const now = parseUtcDate(today);
  const diffDays = Math.floor(
    (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(0, diffDays + 1);
}

export function isTargetMet(cycle: CycleState): boolean {
  return cycle.currentCheckins >= cycle.targetCheckins;
}

export function isTargetReachable(cycle: CycleState, today: string): boolean {
  if (isTargetMet(cycle)) return true;
  const needed = cycle.targetCheckins - cycle.currentCheckins;
  const remaining = daysRemaining(cycle.endDate, today);
  return remaining >= needed;
}

export function resolveCycleStatus(
  cycle: CycleState,
  today: string
): CycleResolution {
  if (isTargetMet(cycle)) return "succeeded";
  if (!isTargetReachable(cycle, today)) return "failed";
  return "active";
}
