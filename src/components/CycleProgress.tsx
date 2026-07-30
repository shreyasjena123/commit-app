import type { CycleRow, CheckinRow } from "@/types/db";

export default function CycleProgress({
  cycle,
  checkins,
}: {
  cycle: CycleRow;
  checkins: CheckinRow[];
}) {
  const checkedDays = new Set(checkins.map((c) => c.day));
  const start = new Date(`${cycle.start_date}T00:00:00Z`);
  const end = new Date(`${cycle.end_date}T00:00:00Z`);
  const days: string[] = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="text-xs uppercase tracking-widest text-muted">This cycle</div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <div
            key={day}
            title={day}
            className={`aspect-square rounded-sm ${
              checkedDays.has(day) ? "bg-accent" : "bg-grid"
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between items-baseline text-sm text-text2">
        <span>
          {checkins.length}/{cycle.target_checkins} check-ins
        </span>
        <span className="text-text font-medium">
          {days.length} day{days.length === 1 ? "" : "s"} total
        </span>
      </div>
      <div className="flex justify-between items-baseline text-sm text-text2">
        <span>Stake at risk</span>
        <span className="text-text font-medium">
          ${(cycle.stake_cents / 100).toFixed(2)}
        </span>
      </div>
    </section>
  );
}
