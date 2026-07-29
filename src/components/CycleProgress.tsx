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
    <section>
      <p>
        {checkins.length} / {cycle.target_checkins} check-ins
      </p>
      <p>Stake at risk: ${(cycle.stake_cents / 100).toFixed(2)}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {days.map((day) => (
          <div
            key={day}
            title={day}
            style={{
              width: 20,
              height: 20,
              background: checkedDays.has(day) ? "#2e7d32" : "#e0e0e0",
            }}
          />
        ))}
      </div>
    </section>
  );
}
