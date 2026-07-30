import { isWithinZone, distanceMeters, type Coordinates } from "@/lib/geo";
import type { CheckinRow } from "@/types/db";

// NOTE: callers must pass a service-role (admin) Supabase client. Users only
// hold SELECT on `checkins` under RLS; the server is the sole writer, and must
// have already verified that the cycle belongs to the authenticated caller.

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => PromiseLike<{
          data: CheckinRow | null;
          error: { code?: string; message: string } | null;
        }>;
      };
    };
  };
}

export interface RecordCheckInParams {
  cycleId: string;
  zone: Coordinates & { radiusMeters: number };
  point: Coordinates;
  today: string; // YYYY-MM-DD
  cycleStartDate: string; // YYYY-MM-DD, inclusive
  cycleEndDate: string; // YYYY-MM-DD, inclusive
}

export type RecordCheckInResult =
  | { ok: true; checkin: CheckinRow }
  | { ok: false; reason: "out_of_zone"; distanceMeters: number }
  | { ok: false; reason: "outside_cycle_window" }
  | { ok: false; reason: "already_checked_in" }
  | { ok: false; reason: "db_error"; message: string };

const UNIQUE_VIOLATION_CODE = "23505";

export async function recordCheckIn(
  supabase: SupabaseLike,
  params: RecordCheckInParams
): Promise<RecordCheckInResult> {
  // Nothing else bounds a check-in's day to the cycle it belongs to, so a
  // check-in made before the window opens or after it closes would otherwise
  // count toward the target. YYYY-MM-DD strings compare correctly as strings.
  if (params.today < params.cycleStartDate || params.today > params.cycleEndDate) {
    return { ok: false, reason: "outside_cycle_window" };
  }

  if (!isWithinZone(params.point, params.zone)) {
    return {
      ok: false,
      reason: "out_of_zone",
      distanceMeters: distanceMeters(params.point, params.zone),
    };
  }

  const { data, error } = await supabase
    .from("checkins")
    .insert({
      cycle_id: params.cycleId,
      lat: params.point.lat,
      lng: params.point.lng,
      day: params.today,
    })
    .select()
    .single();

  if (error) {
    if (error.code === UNIQUE_VIOLATION_CODE) {
      return { ok: false, reason: "already_checked_in" };
    }
    return { ok: false, reason: "db_error", message: error.message };
  }

  return { ok: true, checkin: data! };
}
