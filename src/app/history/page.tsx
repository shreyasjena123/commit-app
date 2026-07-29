import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CycleRow } from "@/types/db";

export default async function HistoryPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: cycles } = await supabase
    .from("cycles")
    .select("*")
    .eq("user_id", user.id)
    .neq("status", "active")
    .order("created_at", { ascending: false })
    .returns<CycleRow[]>();

  return (
    <main>
      <h1>History</h1>
      <a href="/dashboard">Back to dashboard</a>
      <ul>
        {(cycles ?? []).map((cycle) => (
          <li key={cycle.id}>
            {cycle.start_date} – {cycle.end_date}: {cycle.target_checkins} check-in target,{" "}
            {cycle.status === "succeeded"
              ? `succeeded, $${(cycle.stake_cents / 100).toFixed(2)} refunded`
              : `failed, $${(cycle.stake_cents / 100).toFixed(2)} charged`}
          </li>
        ))}
      </ul>
    </main>
  );
}
