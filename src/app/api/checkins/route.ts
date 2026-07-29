import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordCheckIn } from "@/lib/checkins";
import { todayInTimeZone } from "@/lib/dates";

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
    .select(
      "id, status, zone_id, timezone, start_date, end_date, zones(lat, lng, radius_meters)"
    )
    .eq("id", cycleId)
    .eq("status", "active")
    .single();

  if (!cycle) {
    return NextResponse.json({ error: "No active cycle found" }, { status: 404 });
  }

  const cycleRow = cycle as unknown as {
    id: string;
    timezone: string;
    start_date: string;
    end_date: string;
    zones: { lat: number; lng: number; radius_meters: number } | null;
  };
  const zoneData = cycleRow.zones;

  if (!zoneData) {
    return NextResponse.json(
      { error: "This commitment's zone could not be loaded." },
      { status: 500 }
    );
  }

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

  // "Today" is a calendar day in the user's own timezone, recorded on the
  // cycle at creation time — not a UTC day, which would shift the boundary for
  // every non-UTC user.
  const today = todayInTimeZone(cycleRow.timezone);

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
