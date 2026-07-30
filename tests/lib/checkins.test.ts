import { describe, it, expect, vi } from "vitest";
import { recordCheckIn } from "@/lib/checkins";

function fakeSupabase({
  insertData,
  insertError,
}: {
  insertData: unknown;
  insertError: { code?: string; message: string } | null;
}) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: insertData, error: insertError }),
        }),
      }),
    }),
  };
}

const zone = { lat: 40.7128, lng: -74.006, radiusMeters: 100 };

describe("recordCheckIn", () => {
  it("rejects a check-in outside the zone without touching the database", async () => {
    const supabase = fakeSupabase({ insertData: null, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.758, lng: -73.9855 }, // ~830m away
      today: "2026-08-01",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual(
      expect.objectContaining({ ok: false, reason: "out_of_zone" })
    );
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("records a valid check-in inside the zone", async () => {
    const checkinRow = {
      id: "checkin-1",
      cycle_id: "cycle-1",
      checked_in_at: "2026-08-01T12:00:00Z",
      lat: 40.7128,
      lng: -74.006,
      day: "2026-08-01",
    };
    const supabase = fakeSupabase({ insertData: checkinRow, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-01",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: true, checkin: checkinRow });

    const fromMock = supabase.from as ReturnType<typeof vi.fn>;
    expect(fromMock).toHaveBeenCalledWith("checkins");
    const insertMock = fromMock.mock.results[0].value.insert as ReturnType<typeof vi.fn>;
    expect(insertMock).toHaveBeenCalledWith({
      cycle_id: "cycle-1",
      lat: 40.7128,
      lng: -74.006,
      day: "2026-08-01",
    });
  });

  it("reports already_checked_in on a unique constraint violation", async () => {
    const supabase = fakeSupabase({
      insertData: null,
      insertError: { code: "23505", message: "duplicate key value" },
    });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-01",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: false, reason: "already_checked_in" });
  });

  it("rejects a check-in before the cycle window opens, without touching the database", async () => {
    const supabase = fakeSupabase({ insertData: null, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-07-31",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: false, reason: "outside_cycle_window" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("rejects a check-in after the cycle window closes", async () => {
    const supabase = fakeSupabase({ insertData: null, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-31",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: false, reason: "outside_cycle_window" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("accepts a check-in on the last day of the window", async () => {
    const checkinRow = {
      id: "checkin-1",
      cycle_id: "cycle-1",
      checked_in_at: "2026-08-30T12:00:00Z",
      lat: 40.7128,
      lng: -74.006,
      day: "2026-08-30",
    };
    const supabase = fakeSupabase({ insertData: checkinRow, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-30",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: true, checkin: checkinRow });
  });

  it("checks the window before the zone, so an out-of-window check-in never reveals distance", async () => {
    const supabase = fakeSupabase({ insertData: null, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.758, lng: -73.9855 },
      today: "2026-09-15",
      cycleStartDate: "2026-08-01",
      cycleEndDate: "2026-08-30",
    });

    expect(result).toEqual({ ok: false, reason: "outside_cycle_window" });
  });
});
