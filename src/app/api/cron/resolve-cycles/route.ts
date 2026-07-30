import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { resolveCycle } from "@/lib/resolve-cycle";
import { createResolveCycleDeps } from "@/lib/resolve-cycle-deps";
import { todayInTimeZone } from "@/lib/dates";
import type { CycleRow } from "@/types/db";

async function handleResolveCycles(request: Request) {
  const cronSecret = process.env.CRON_SECRET;

  // Without this guard the comparison below becomes `!== "Bearer undefined"`,
  // which any caller can satisfy by literally sending that header. A missing
  // secret is a deployment fault, so fail closed rather than open.
  if (!cronSecret) {
    console.error("[resolve-cycles] CRON_SECRET is not configured; refusing to run");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminSupabaseClient();
  const deps = createResolveCycleDeps(supabase, getStripeClient());

  const { data: activeCycles } = await supabase
    .from("cycles")
    .select("*")
    .eq("status", "active");

  const now = new Date();
  const results = [];
  for (const cycle of (activeCycles ?? []) as CycleRow[]) {
    try {
      // Reachability is judged against the calendar day in the user's own
      // timezone, so a cycle is never failed a day early (or given a day of
      // grace) purely because of the server's UTC offset.
      const today = todayInTimeZone(cycle.timezone, now);
      const status = await resolveCycle(deps, cycle, today);
      if (status === "already_resolved") {
        console.warn(
          `[resolve-cycles] cycle ${cycle.id} was claimed by a concurrent invocation; skipping`
        );
      }
      results.push({ cycleId: cycle.id, status });
    } catch (err) {
      results.push({ cycleId: cycle.id, status: "error", error: String(err) });
    }
  }

  return NextResponse.json({ resolved: results });
}

// Vercel Cron Jobs invoke this endpoint via GET and automatically attach
// `Authorization: Bearer <CRON_SECRET>` (using the CRON_SECRET env var set
// on the Vercel project). POST is kept for local/manual curl-based testing.
export const GET = handleResolveCycles;
export const POST = handleResolveCycles;
