import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CycleRow } from "@/types/db";

function outcomeLabel(cycle: CycleRow): string {
  const stake = `$${(cycle.stake_cents / 100).toFixed(2)}`;

  switch (cycle.status) {
    case "succeeded":
      // Nothing is ever charged on success — there is no refund to describe.
      return `succeeded, ${stake} never charged`;
    case "failed":
      return `failed, ${stake} charged`;
    case "failed_payment_pending":
      // The stake was NOT collected: the off-session charge itself errored.
      return `failed, ${stake} could not be charged — please update your card`;
    default:
      return cycle.status;
  }
}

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
            {outcomeLabel(cycle)}
          </li>
        ))}
      </ul>
    </main>
  );
}
