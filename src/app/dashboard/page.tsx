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
      <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
        <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
        <h1 className="text-xl font-semibold tracking-tight">No active commitment</h1>
        <p className="text-text2">Start a commitment to begin tracking check-ins.</p>
        <a
          href="/cycles/new"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm text-center"
        >
          Start a commitment
        </a>
        {/* Zone creation was previously unreachable from anywhere in the app. */}
        <a href="/zones/new" className="text-accent text-sm hover:underline">
          Set up a zone
        </a>
        <a href="/history" className="text-accent text-sm hover:underline">
          View history
        </a>
      </main>
    );
  }

  const { data: checkins } = await supabase
    .from("checkins")
    .select("*")
    .eq("cycle_id", cycle.id)
    .returns<CheckinRow[]>();

  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <CycleProgress cycle={cycle} checkins={checkins ?? []} />
      <CheckInButton cycleId={cycle.id} />
      <a href="/history" className="text-accent text-sm hover:underline">
        View history
      </a>
    </main>
  );
}
