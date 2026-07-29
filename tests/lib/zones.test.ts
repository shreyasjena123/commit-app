import { describe, it, expect, vi } from "vitest";
import { createZone } from "@/lib/zones";

function fakeSupabase(insertResult: unknown) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: insertResult, error: null }),
        }),
      }),
    }),
  };
}

describe("createZone", () => {
  it("inserts a zone row scoped to the given user", async () => {
    const zoneRow = {
      id: "zone-1",
      user_id: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radius_meters: 100,
      created_at: "2026-07-28T00:00:00Z",
    };
    const supabase = fakeSupabase(zoneRow);

    const result = await createZone(supabase as never, {
      userId: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radiusMeters: 100,
    });

    expect(supabase.from).toHaveBeenCalledWith("zones");
    expect(result).toEqual(zoneRow);
  });
});
