import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordCheckIn } from "@/lib/checkins";
import { todayInTimeZone } from "@/lib/dates";
import { getStripeClient } from "@/lib/stripe";
import { resolveCycle, type ResolveCycleOutcome } from "@/lib/resolve-cycle";
import { createResolveCycleDeps } from "@/lib/resolve-cycle-deps";
import {
  INVALID_JSON_MESSAGE,
  badRequest,
  handleUnexpectedError,
  readJsonBody,
  serverError,
} from "@/lib/api-utils";
import type { CycleRow } from "@/types/db";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return badRequest(INVALID_JSON_MESSAGE);
    }

    const { cycleId, lat, lng, accuracyMeters } = (parsed.body ?? {}) as Record<
      string,
      unknown
    >;

    if (
      typeof cycleId !== "string" ||
      cycleId.length === 0 ||
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      return badRequest("A cycle id and numeric coordinates are required.");
    }

    const { data: cycle } = await supabase
      .from("cycles")
      // The full row is needed so the cycle can be re-resolved in-line below.
      .select("*, zones(lat, lng, radius_meters)")
      .eq("id", cycleId)
      .eq("status", "active")
      .maybeSingle();

    if (!cycle) {
      return NextResponse.json({ error: "No active cycle found" }, { status: 404 });
    }

    const cycleRow = cycle as unknown as CycleRow & {
      zones: { lat: number; lng: number; radius_meters: number } | null;
    };
    const zoneData = cycleRow.zones;

    // Under the pre-0002 RLS policies a cross-user zone_id made this join come
    // back null and the route crashed dereferencing it. That path should no
    // longer be reachable (cycle creation verifies zone ownership), but a null
    // join is a server-side data problem either way, not a client error.
    if (!zoneData) {
      console.error(
        `[checkins] cycle ${cycleRow.id} has an unreadable zone ${cycleRow.zone_id}`
      );
      return serverError("This commitment's zone could not be loaded.");
    }

    // Per the spec, a coarse GPS reading is a *warning* alongside a successful
    // check-in, not a block: the zone-distance check is the only gate.
    const accuracyWarning =
      typeof accuracyMeters === "number" && accuracyMeters > zoneData.radius_meters
        ? "Your location reading was imprecise (accurate to about " +
          `${Math.round(accuracyMeters)}m, wider than the zone itself), so this ` +
          "check-in may not reflect exactly where you are."
        : null;

    // The cycle lookup above runs on the RLS-scoped client, so reaching this
    // point proves the cycle belongs to the caller. The insert itself needs the
    // service-role client because users have SELECT-only access to `checkins` —
    // the server is the sole authority for writing check-in rows.
    const admin = createAdminSupabaseClient();

    // "Today" is a calendar day in the user's own timezone, recorded on the
    // cycle at creation time — not a UTC day, which would shift the boundary
    // for every non-UTC user.
    const today = todayInTimeZone(cycleRow.timezone);

    const result = await recordCheckIn(admin, {
      cycleId,
      zone: {
        lat: zoneData.lat,
        lng: zoneData.lng,
        radiusMeters: zoneData.radius_meters,
      },
      point: { lat, lng },
      today,
      cycleStartDate: cycleRow.start_date,
      cycleEndDate: cycleRow.end_date,
    });

    if (!result.ok) {
      if (result.reason === "db_error") {
        // A failed insert is the server's fault, not the caller's.
        console.error(
          `[checkins] insert failed for cycle ${cycleRow.id}:`,
          result.message
        );
        return serverError("Something went wrong recording your check-in.");
      }

      const messages: Record<string, string> = {
        out_of_zone: `You're too far from the zone (${Math.round(
          (result as { distanceMeters: number }).distanceMeters
        )}m away).`,
        outside_cycle_window: `Today (${today}) is outside this commitment's window (${cycleRow.start_date} to ${cycleRow.end_date}).`,
        already_checked_in: "You've already checked in today.",
      };
      return badRequest(messages[result.reason]);
    }

    // Re-resolve the cycle right away, using the same logic and wiring as the
    // daily cron. Without this, a user who hits their target sits in limbo —
    // the dashboard keeps showing an active cycle and a live check-in button —
    // until the next cron run, contradicting the spec's "immediately marked
    // succeeded". A resolution failure must not fail the check-in itself, which
    // is already committed; the cron will pick the cycle up on its next pass.
    let cycleStatus: ResolveCycleOutcome = "active";
    try {
      cycleStatus = await resolveCycle(
        createResolveCycleDeps(admin, getStripeClient()),
        cycleRow,
        today
      );
    } catch (err) {
      console.error(
        `[checkins] post-check-in resolution failed for cycle ${cycleRow.id}:`,
        err
      );
    }

    return NextResponse.json(
      { checkin: result.checkin, warning: accuracyWarning, cycleStatus },
      { status: 201 }
    );
  } catch (err) {
    return handleUnexpectedError("checkins.POST", err);
  }
}
