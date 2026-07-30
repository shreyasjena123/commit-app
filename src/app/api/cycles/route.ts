import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { ActiveCycleExistsError, createCycle } from "@/lib/cycles-repo";
import { validateCycleInput } from "@/lib/cycle-validation";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  const validation = validateCycleInput(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }
  const input = validation.value;

  // The zone must belong to the caller. A foreign zone_id would otherwise
  // insert cleanly — foreign keys do not respect RLS — and every later check-in
  // would fail on the now-unreadable zones() join. Scoped by user_id as well as
  // id so this holds regardless of which client performs the read.
  const { data: zone } = await supabase
    .from("zones")
    .select("id")
    .eq("id", input.zoneId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!zone) {
    return NextResponse.json({ error: "Zone not found" }, { status: 400 });
  }

  // RLS gives users SELECT-only access to `cycles`; the write itself runs with
  // the service-role client, after the auth check above has established who the
  // caller is. The user_id is always taken from the session, never the body.
  const admin = createAdminSupabaseClient();

  try {
    const cycle = await createCycle(admin, {
      userId: user.id,
      ...input,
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
