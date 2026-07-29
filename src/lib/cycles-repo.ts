import type { CycleRow } from "@/types/db";

// NOTE: callers must pass a service-role (admin) Supabase client. Users only
// hold SELECT on `cycles` under RLS; every write goes through server-side code
// after a route-level auth check has established the caller's identity.

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => PromiseLike<{
          data: CycleRow | null;
          error: { code?: string; message: string } | null;
        }>;
      };
    };
  };
}

const UNIQUE_VIOLATION_CODE = "23505";

export const ACTIVE_CYCLE_EXISTS_MESSAGE =
  "You already have an active commitment — finish or wait for it to resolve before starting another.";

/**
 * Thrown when the `cycles_one_active_per_user` partial unique index rejects the
 * insert because the user already has an active cycle. Callers map this to 409.
 */
export class ActiveCycleExistsError extends Error {
  constructor(message: string = ACTIVE_CYCLE_EXISTS_MESSAGE) {
    super(message);
    this.name = "ActiveCycleExistsError";
  }
}

export interface CreateCycleParams {
  userId: string;
  zoneId: string;
  stakeCents: number;
  startDate: string;
  endDate: string;
  targetCheckins: number;
  /** IANA timezone the cycle's calendar days are computed in. */
  timezone: string;
  stripeSetupIntentId: string;
  stripePaymentMethodId: string;
}

export async function createCycle(
  supabase: SupabaseLike,
  params: CreateCycleParams
): Promise<CycleRow> {
  if (!params.stripePaymentMethodId) {
    throw new Error("A saved card is required to start a cycle");
  }

  const { data, error } = await supabase
    .from("cycles")
    .insert({
      user_id: params.userId,
      zone_id: params.zoneId,
      stake_cents: params.stakeCents,
      start_date: params.startDate,
      end_date: params.endDate,
      target_checkins: params.targetCheckins,
      timezone: params.timezone,
      status: "active",
      stripe_setup_intent_id: params.stripeSetupIntentId,
      stripe_payment_method_id: params.stripePaymentMethodId,
    })
    .select()
    .single();

  if (error?.code === UNIQUE_VIOLATION_CODE) {
    // The only unique constraint on `cycles` is one-active-cycle-per-user.
    throw new ActiveCycleExistsError();
  }

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create cycle");
  }
  return data;
}
