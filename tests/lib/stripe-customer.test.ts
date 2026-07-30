import { describe, it, expect, vi } from "vitest";
import {
  getOrCreateStripeCustomerId,
  getStripeCustomerId,
  STRIPE_CUSTOMER_METADATA_KEY,
  type StripeCustomerDeps,
} from "@/lib/stripe-customer";

function fakeDeps(
  metadata: Record<string, unknown>,
  email: string | null = "user@example.com"
): StripeCustomerDeps {
  return {
    readUser: vi.fn().mockResolvedValue({ email, metadata }),
    createCustomer: vi.fn().mockResolvedValue("cus_new"),
    writeCustomerId: vi.fn().mockResolvedValue(undefined),
  };
}

describe("getOrCreateStripeCustomerId", () => {
  it("reuses an existing customer id without calling Stripe", async () => {
    const deps = fakeDeps({ [STRIPE_CUSTOMER_METADATA_KEY]: "cus_existing" });

    const result = await getOrCreateStripeCustomerId(deps, "user-1");

    expect(result).toBe("cus_existing");
    expect(deps.createCustomer).not.toHaveBeenCalled();
    expect(deps.writeCustomerId).not.toHaveBeenCalled();
  });

  it("creates and persists a customer when the user has none", async () => {
    const deps = fakeDeps({});

    const result = await getOrCreateStripeCustomerId(deps, "user-1");

    expect(result).toBe("cus_new");
    expect(deps.createCustomer).toHaveBeenCalledWith({
      userId: "user-1",
      email: "user@example.com",
    });
    expect(deps.writeCustomerId).toHaveBeenCalledWith("user-1", "cus_new", {});
  });

  it("preserves unrelated metadata when persisting the customer id", async () => {
    const deps = fakeDeps({ nickname: "Sam" });

    await getOrCreateStripeCustomerId(deps, "user-1");

    expect(deps.writeCustomerId).toHaveBeenCalledWith("user-1", "cus_new", {
      nickname: "Sam",
    });
  });

  it("treats a blank stored value as missing", async () => {
    const deps = fakeDeps({ [STRIPE_CUSTOMER_METADATA_KEY]: "" });

    const result = await getOrCreateStripeCustomerId(deps, "user-1");

    expect(result).toBe("cus_new");
    expect(deps.createCustomer).toHaveBeenCalled();
  });

  it("handles a user with no email", async () => {
    const deps = fakeDeps({}, null);

    await getOrCreateStripeCustomerId(deps, "user-1");

    expect(deps.createCustomer).toHaveBeenCalledWith({
      userId: "user-1",
      email: null,
    });
  });
});

describe("getStripeCustomerId", () => {
  it("returns the stored customer id", async () => {
    const deps = fakeDeps({ [STRIPE_CUSTOMER_METADATA_KEY]: "cus_existing" });

    expect(await getStripeCustomerId(deps, "user-1")).toBe("cus_existing");
  });

  it("returns null and never creates a customer when none is stored", async () => {
    const deps = fakeDeps({});

    expect(await getStripeCustomerId(deps, "user-1")).toBeNull();
    expect(deps.createCustomer).not.toHaveBeenCalled();
  });
});
