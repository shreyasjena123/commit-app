import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import CycleProgress from "@/components/CycleProgress";
import CheckInButton from "@/components/CheckInButton";
import type { CycleRow, CheckinRow } from "@/types/db";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: cycle } = await supabase
    .from("cycles")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<CycleRow>();

  if (!cycle) {
    return (
      <main>
        <h1>Commit</h1>
        <p>No active commitment yet.</p>
        <p>
          <a href="/cycles/new">Start a commitment</a>
        </p>
        {/* Zone creation was previously unreachable from anywhere in the app. */}
        <p>
          <a href="/zones/new">Set up a zone</a>
        </p>
        <p>
          <a href="/history">View history</a>
        </p>
      </main>
    );
  }

  const { data: checkins } = await supabase
    .from("checkins")
    .select("*")
    .eq("cycle_id", cycle.id)
    .returns<CheckinRow[]>();

  return (
    <main>
      <h1>Commit</h1>
      <CycleProgress cycle={cycle} checkins={checkins ?? []} />
      <CheckInButton cycleId={cycle.id} />
      <a href="/history">View history</a>
    </main>
  );
}
