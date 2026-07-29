import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { resolveCycle, type ResolveCycleDeps } from "@/lib/resolve-cycle";
import { todayInTimeZone } from "@/lib/dates";
import {
  createStripeCustomerDeps,
  getStripeCustomerId,
} from "@/lib/stripe-customer";
import type { CycleRow, CycleStatus } from "@/types/db";

async function handleResolveCycles(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminSupabaseClient();
  const stripe = getStripeClient();

  const deps: ResolveCycleDeps = {
    countCheckins: async (cycleId) => {
      const { count } = await supabase
        .from("checkins")
        .select("id", { count: "exact", head: true })
        .eq("cycle_id", cycleId);
      return count ?? 0;
    },
    updateCycleStatus: async (cycleId, status: CycleStatus) => {
      // Conditional on the row still being 'active', so the update itself is
      // the claim: if another invocation already resolved this cycle, no rows
      // come back and the caller knows not to charge.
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
          // invocations somehow both reach this point, Stripe charges once.
          { idempotencyKey: `cycle-stake-${cycleId}` }
        );
      } catch (err) {
        // Stopgap diagnostics: `failed_payment_pending` has no retry path and no
        // user notification yet (both out of scope for this pass), so without a
        // log there is no trail at all explaining why a stake went uncharged.
        console.error(
          `[resolve-cycles] stake charge failed for cycle ${cycleId} (user ${userId}, ${amountCents} cents):`,
          err
        );
        await supabase
          .from("cycles")
          .update({ status: "failed_payment_pending" })
          .eq("id", cycleId);
      }
    },
  };

  const { data: activeCycles } = await supabase
    .from("cycles")
    .select("*")
    .eq("status", "active");

  const now = new Date();
  const results = [];
  for (const cycle of (activeCycles ?? []) as CycleRow[]) {
    try {
      // Reachability is judged against the calendar day in the user's own
      // timezone, so a cycle is never failed a day early (or given a day of
      // grace) purely because of the server's UTC offset.
      const today = todayInTimeZone(cycle.timezone, now);
      const status = await resolveCycle(deps, cycle, today);
      if (status === "already_resolved") {
        console.warn(
          `[resolve-cycles] cycle ${cycle.id} was claimed by a concurrent invocation; skipping`
        );
      }
      results.push({ cycleId: cycle.id, status });
    } catch (err) {
      results.push({ cycleId: cycle.id, status: "error", error: String(err) });
    }
  }

  return NextResponse.json({ resolved: results });
}

// Vercel Cron Jobs invoke this endpoint via GET and automatically attach
// `Authorization: Bearer <CRON_SECRET>` (using the CRON_SECRET env var set
// on the Vercel project). POST is kept for local/manual curl-based testing.
export const GET = handleResolveCycles;
export const POST = handleResolveCycles;
