import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import {
  createStripeCustomerDeps,
  getOrCreateStripeCustomerId,
} from "@/lib/stripe-customer";
import { handleUnexpectedError } from "@/lib/api-utils";

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const stripe = getStripeClient();

    // The PaymentMethod saved by this SetupIntent must be attached to a Stripe
    // Customer, otherwise the off-session charge on cycle failure cannot reuse
    // it. Creating the SetupIntent with `customer` makes Stripe attach the
    // PaymentMethod to that Customer on confirmation.
    const customerId = await getOrCreateStripeCustomerId(
      createStripeCustomerDeps(createAdminSupabaseClient(), stripe),
      user.id
    );

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      usage: "off_session",
      metadata: { user_id: user.id },
    });

    return NextResponse.json({
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id,
    });
  } catch (err) {
    return handleUnexpectedError("stripe.setup-intent.POST", err);
  }
}
