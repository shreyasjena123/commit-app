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
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">History</h1>
        <a href="/dashboard" className="text-accent text-sm hover:underline">
          Dashboard
        </a>
      </div>
      {(cycles ?? []).length === 0 && (
        <p className="text-text2 text-sm">No past commitments yet.</p>
      )}
      <ul className="flex flex-col gap-3">
        {(cycles ?? []).map((cycle) => (
          <li
            key={cycle.id}
            className="bg-card border border-line rounded-2xl p-4 flex flex-col gap-1"
          >
            <div className="text-sm text-text2">
              {cycle.start_date} – {cycle.end_date}
            </div>
            <div className="text-sm text-text2">
              {cycle.target_checkins} check-in target
            </div>
            <div className="text-sm text-text font-medium">{outcomeLabel(cycle)}</div>
          </li>
        ))}
      </ul>
    </main>
  );
}
