import { describe, it, expect, vi } from "vitest";
import { createCycle } from "@/lib/cycles-repo";

function fakeSupabase(insertResult: unknown) {
  const insertMock = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({ data: insertResult, error: null }),
    }),
  });
  return {
    from: vi.fn().mockReturnValue({
      insert: insertMock,
    }),
    _insertMock: insertMock,
  };
}

describe("createCycle", () => {
  it("inserts a cycle row with the given payment method attached", async () => {
    const cycleRow = {
      id: "cycle-1",
      user_id: "user-1",
      zone_id: "zone-1",
      stake_cents: 5000,
      start_date: "2026-08-01",
      end_date: "2026-08-30",
      target_checkins: 15,
      status: "active",
      stripe_setup_intent_id: "seti_1",
      stripe_payment_method_id: "pm_1",
      created_at: "2026-08-01T00:00:00Z",
    };
    const supabase = fakeSupabase(cycleRow);

    const result = await createCycle(supabase as never, {
      userId: "user-1",
      zoneId: "zone-1",
      stakeCents: 5000,
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      stripeSetupIntentId: "seti_1",
      stripePaymentMethodId: "pm_1",
    });

    expect(supabase.from).toHaveBeenCalledWith("cycles");
    expect((supabase as any)._insertMock).toHaveBeenCalledWith({
      user_id: "user-1",
      zone_id: "zone-1",
      stake_cents: 5000,
      start_date: "2026-08-01",
      end_date: "2026-08-30",
      target_checkins: 15,
      status: "active",
      stripe_setup_intent_id: "seti_1",
      stripe_payment_method_id: "pm_1",
    });
    expect(result.status).toBe("active");
  });

  it("throws if no payment method is provided", async () => {
    const supabase = fakeSupabase(null);
    await expect(
      createCycle(supabase as never, {
        userId: "user-1",
        zoneId: "zone-1",
        stakeCents: 5000,
        startDate: "2026-08-01",
        endDate: "2026-08-30",
        targetCheckins: 15,
        stripeSetupIntentId: "seti_1",
        stripePaymentMethodId: "",
      })
    ).rejects.toThrow("A saved card is required to start a cycle");
  });
});
