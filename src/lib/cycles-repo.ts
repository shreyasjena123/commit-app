import type { CycleRow } from "@/types/db";

// NOTE: callers must pass a service-role (admin) Supabase client. Users only
// hold SELECT on `cycles` under RLS; every write goes through server-side code
// after a route-level auth check has established the caller's identity.

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => PromiseLike<{ data: CycleRow | null; error: { message: string } | null }>;
      };
    };
  };
}

export interface CreateCycleParams {
  userId: string;
  zoneId: string;
  stakeCents: number;
  startDate: string;
  endDate: string;
  targetCheckins: number;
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
      status: "active",
      stripe_setup_intent_id: params.stripeSetupIntentId,
      stripe_payment_method_id: params.stripePaymentMethodId,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create cycle");
  }
  return data;
}
