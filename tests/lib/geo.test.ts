import { describe, it, expect } from "vitest";
import { distanceMeters, isWithinZone } from "@/lib/geo";

describe("distanceMeters", () => {
  it("returns 0 for identical points", () => {
    const p = { lat: 40.7128, lng: -74.006 };
    expect(distanceMeters(p, p)).toBeCloseTo(0, 1);
  });

  it("returns roughly the known distance between two NYC landmarks", () => {
    // Empire State Building to Times Square, ~1021m apart.
    const empireState = { lat: 40.748817, lng: -73.985428 };
    const timesSquare = { lat: 40.758, lng: -73.9855 };
    const d = distanceMeters(empireState, timesSquare);
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(1050);
  });
});

describe("isWithinZone", () => {
  const zone = { lat: 40.7128, lng: -74.006, radiusMeters: 100 };

  it("returns true when point is at the zone center", () => {
    expect(isWithinZone({ lat: 40.7128, lng: -74.006 }, zone)).toBe(true);
  });

  it("returns false when point is far outside the radius", () => {
    expect(isWithinZone({ lat: 40.758, lng: -73.9855 }, zone)).toBe(false);
  });
});
