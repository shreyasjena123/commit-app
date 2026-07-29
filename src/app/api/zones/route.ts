import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createZone } from "@/lib/zones";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { name, lat, lng, radiusMeters } = body;

  if (
    typeof name !== "string" ||
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    typeof radiusMeters !== "number" ||
    radiusMeters <= 0
  ) {
    return NextResponse.json({ error: "Invalid zone parameters" }, { status: 400 });
  }

  const zone = await createZone(supabase, { userId: user.id, name, lat, lng, radiusMeters });
  return NextResponse.json({ zone }, { status: 201 });
}
