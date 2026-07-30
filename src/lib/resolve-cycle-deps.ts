import type Stripe from "stripe";
import type { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ResolveCycleDeps } from "@/lib/resolve-cycle";
import type { CycleStatus } from "@/types/db";
import {
  createStripeCustomerDeps,
  getStripeCustomerId,
} from "@/lib/stripe-customer";

type AdminSupabaseClient = ReturnType<typeof createAdminSupabaseClient>;

/**
 * Builds the real service-backed {@link ResolveCycleDeps}.
 *
 * Shared by the daily cron and the check-in route: a cycle that reaches its
 * target must be marked succeeded immediately, not at the next cron run, so
 * both entry points need identical wiring.
 */
export function createResolveCycleDeps(
  supabase: AdminSupabaseClient,
  stripe: Stripe
): ResolveCycleDeps {
  return {
    countCheckins: async (cycleId) => {
      const { count } = await supabase
        .from("checkins")
        .select("id", { count: "exact", head: true })
        .eq("cycle_id", cycleId);
      return count ?? 0;
    },

    updateCycleStatus: async (cycleId, status: CycleStatus) => {
      // Conditional on the row still being 'active', so the update itself is
      // the claim: if another invocation (cron vs. check-in, or two overlapping
      // cron runs) already resolved this cycle, no rows come back and the
      // caller knows not to charge.
      const { data } = await supabase
        .from("cycles")
        .update({ status })
        .eq("id", cycleId)
        .eq("status", "active")
        .select("id");
      return (data?.length ?? 0) > 0;
    },

    chargeStake: async ({ paymentMethodId, amountCents, cycleId, userId }) => {
      try {
        // The saved PaymentMethod is attached to the user's Stripe Customer
        // (see /api/stripe/setup-intent), and off-session reuse requires
        // passing that Customer alongside it.
        const customerId = await getStripeCustomerId(
          createStripeCustomerDeps(supabase, stripe),
          userId
        );

        await stripe.paymentIntents.create(
          {
            amount: amountCents,
            currency: "usd",
            payment_method: paymentMethodId,
            customer: customerId ?? undefined,
            off_session: true,
            confirm: true,
            metadata: { cycle_id: cycleId, user_id: userId },
          },
          // Defence in depth behind the conditional status update: even if two
          // callers somehow both reach this point, Stripe charges once.
          { idempotencyKey: `cycle-stake-${cycleId}` }
        );
      } catch (err) {
        // Stopgap diagnostics: `failed_payment_pending` has no retry path and no
        // user notification yet (both out of scope for this pass), so without a
        // log there is no trail at all explaining why a stake went uncharged.
        console.error(
          `[resolve-cycle] stake charge failed for cycle ${cycleId} (user ${userId}, ${amountCents} cents):`,
          err
        );
        await supabase
          .from("cycles")
          .update({ status: "failed_payment_pending" })
          .eq("id", cycleId);
      }
    },
  };
}
