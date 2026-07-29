import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordCheckIn } from "@/lib/checkins";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { cycleId, lat, lng, accuracyMeters } = body;

  const { data: cycle } = await supabase
    .from("cycles")
    .select("id, status, zone_id, zones(lat, lng, radius_meters)")
    .eq("id", cycleId)
    .eq("status", "active")
    .single();

  if (!cycle) {
    return NextResponse.json({ error: "No active cycle found" }, { status: 404 });
  }

  const zoneData = (cycle as unknown as {
    zones: { lat: number; lng: number; radius_meters: number };
  }).zones;

  if (typeof accuracyMeters === "number" && accuracyMeters > zoneData.radius_meters) {
    return NextResponse.json(
      {
        error:
          "Your location reading isn't precise enough to confirm you're in the zone. Try again with better GPS signal.",
      },
      { status: 400 }
    );
  }

  // The cycle lookup above runs on the RLS-scoped client, so reaching this
  // point proves the cycle belongs to the caller. The insert itself needs the
  // service-role client because users have SELECT-only access to `checkins` —
  // the server is the sole authority for writing check-in rows.
  const admin = createAdminSupabaseClient();

  const today = new Date().toISOString().slice(0, 10);
  const result = await recordCheckIn(admin, {
    cycleId,
    zone: { lat: zoneData.lat, lng: zoneData.lng, radiusMeters: zoneData.radius_meters },
    point: { lat, lng },
    today,
  });

  if (!result.ok) {
    const messages: Record<string, string> = {
      out_of_zone: `You're too far from the zone (${Math.round(
        (result as { distanceMeters: number }).distanceMeters
      )}m away).`,
      already_checked_in: "You've already checked in today.",
      db_error: "Something went wrong recording your check-in.",
    };
    return NextResponse.json({ error: messages[result.reason] }, { status: 400 });
  }

  return NextResponse.json({ checkin: result.checkin }, { status: 201 });
}
