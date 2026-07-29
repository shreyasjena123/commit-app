import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createCycle } from "@/lib/cycles-repo";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const {
    zoneId,
    stakeCents,
    startDate,
    endDate,
    targetCheckins,
    stripeSetupIntentId,
    stripePaymentMethodId,
  } = body;

  try {
    const cycle = await createCycle(supabase, {
      userId: user.id,
      zoneId,
      stakeCents,
      startDate,
      endDate,
      targetCheckins,
      stripeSetupIntentId,
      stripePaymentMethodId,
    });
    return NextResponse.json({ cycle }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create cycle";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
