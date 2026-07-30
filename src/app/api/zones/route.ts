import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createZone } from "@/lib/zones";
import {
  INVALID_JSON_MESSAGE,
  badRequest,
  handleUnexpectedError,
  readJsonBody,
} from "@/lib/api-utils";
import type { ZoneRow } from "@/types/db";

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

    const { name, lat, lng, radiusMeters } = (parsed.body ?? {}) as Record<
      string,
      unknown
    >;

    if (
      typeof name !== "string" ||
      name.trim().length === 0 ||
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      typeof radiusMeters !== "number" ||
      radiusMeters <= 0
    ) {
      return badRequest("Invalid zone parameters");
    }

    const zone = await createZone(supabase, {
      userId: user.id,
      name,
      lat,
      lng,
      radiusMeters,
    });
    return NextResponse.json({ zone }, { status: 201 });
  } catch (err) {
    return handleUnexpectedError("zones.POST", err);
  }
}

/**
 * Lists the authenticated user's zones. Used by the cycle-creation page to
 * render a zone picker instead of asking the user for a raw UUID.
 */
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Scoped by user_id explicitly as well as by RLS.
    const { data: zones, error } = await supabase
      .from("zones")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .returns<ZoneRow[]>();

    if (error) {
      return handleUnexpectedError("zones.GET", error);
    }

    return NextResponse.json({ zones: zones ?? [] });
  } catch (err) {
    return handleUnexpectedError("zones.GET", err);
  }
}
