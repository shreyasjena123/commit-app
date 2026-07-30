import { describe, it, expect } from "vitest";
import { getStripeClient } from "@/lib/stripe";

describe("getStripeClient", () => {
  it("returns a Stripe client instance", () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_fake";
    const stripe = getStripeClient();
    expect(stripe).toBeDefined();
    expect(typeof stripe.setupIntents.create).toBe("function");
  });
});
