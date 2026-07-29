import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { ActiveCycleExistsError, createCycle } from "@/lib/cycles-repo";
import { DEFAULT_TIME_ZONE, isValidTimeZone } from "@/lib/dates";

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
    timezone,
    stripeSetupIntentId,
    stripePaymentMethodId,
  } = body;

  // The client reports its IANA timezone; every calendar-day computation for
  // this cycle (check-in day, resolution) is then derived from it server-side.
  const cycleTimeZone = isValidTimeZone(timezone) ? timezone : DEFAULT_TIME_ZONE;

  // RLS gives users SELECT-only access to `cycles`; the write itself runs with
  // the service-role client, after the auth check above has established who the
  // caller is. The user_id is always taken from the session, never the body.
  const admin = createAdminSupabaseClient();

  try {
    const cycle = await createCycle(admin, {
      userId: user.id,
      zoneId,
      stakeCents,
      startDate,
      endDate,
      targetCheckins,
      timezone: cycleTimeZone,
      stripeSetupIntentId,
      stripePaymentMethodId,
    });
    return NextResponse.json({ cycle }, { status: 201 });
  } catch (err) {
    if (err instanceof ActiveCycleExistsError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const message = err instanceof Error ? err.message : "Failed to create cycle";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
