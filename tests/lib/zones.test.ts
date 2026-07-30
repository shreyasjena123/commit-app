import { describe, it, expect, vi } from "vitest";
import { createZone } from "@/lib/zones";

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

    const insertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: zoneRow, error: null }),
      }),
    });
    const supabase = {
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    };

    const result = await createZone(supabase as never, {
      userId: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radiusMeters: 100,
    });

    expect(supabase.from).toHaveBeenCalledWith("zones");
    expect(insertMock).toHaveBeenCalledWith({
      user_id: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radius_meters: 100,
    });
    expect(result).toEqual(zoneRow);
  });
});
