import type Stripe from "stripe";

/**
 * A saved PaymentMethod can only be reused off-session if it is attached to a
 * Stripe Customer, so every user needs exactly one Customer before their
 * SetupIntent is created. The customer id is persisted in Supabase Auth user
 * metadata (`user_metadata.stripe_customer_id`) rather than a new table, to
 * avoid a schema migration for a single scalar.
 */

export const STRIPE_CUSTOMER_METADATA_KEY = "stripe_customer_id";

export interface StripeCustomerDeps {
  /** Reads the user's email and current auth metadata. */
  readUser: (
    userId: string
  ) => Promise<{ email: string | null; metadata: Record<string, unknown> }>;
  /** Creates a Stripe Customer and returns its id. */
  createCustomer: (params: {
    userId: string;
    email: string | null;
  }) => Promise<string>;
  /** Persists the customer id, preserving any other metadata already present. */
  writeCustomerId: (
    userId: string,
    customerId: string,
    existingMetadata: Record<string, unknown>
  ) => Promise<void>;
}

function readStoredCustomerId(
  metadata: Record<string, unknown>
): string | null {
  const value = metadata[STRIPE_CUSTOMER_METADATA_KEY];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Returns the user's Stripe Customer id, creating and persisting one on first
 * use. Idempotent for a user that already has one — no Stripe call is made.
 */
export async function getOrCreateStripeCustomerId(
  deps: StripeCustomerDeps,
  userId: string
): Promise<string> {
  const { email, metadata } = await deps.readUser(userId);

  const existing = readStoredCustomerId(metadata);
  if (existing) {
    return existing;
  }

  const customerId = await deps.createCustomer({ userId, email });
  await deps.writeCustomerId(userId, customerId, metadata);
  return customerId;
}

/**
 * Returns the user's stored Stripe Customer id, or null if they have none.
 * Used on the charge path, which must never create a Customer (a freshly
 * created one would not have the saved PaymentMethod attached).
 */
export async function getStripeCustomerId(
  deps: Pick<StripeCustomerDeps, "readUser">,
  userId: string
): Promise<string | null> {
  const { metadata } = await deps.readUser(userId);
  return readStoredCustomerId(metadata);
}

interface AdminAuthLike {
  auth: {
    admin: {
      getUserById: (userId: string) => PromiseLike<{
        data: {
          user: {
            email?: string | null;
            user_metadata?: Record<string, unknown> | null;
          } | null;
        };
        error: { message: string } | null;
      }>;
      updateUserById: (
        userId: string,
        attributes: { user_metadata: Record<string, unknown> }
      ) => PromiseLike<{ error: { message: string } | null }>;
    };
  };
}

/**
 * Wires {@link StripeCustomerDeps} to the real service-role Supabase client and
 * Stripe client. Kept separate from the logic above so the logic stays unit
 * testable without touching either service.
 */
export function createStripeCustomerDeps(
  admin: AdminAuthLike,
  stripe: Pick<Stripe, "customers">
): StripeCustomerDeps {
  return {
    readUser: async (userId) => {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error || !data.user) {
        throw new Error(error?.message ?? `User ${userId} not found`);
      }
      return {
        email: data.user.email ?? null,
        metadata: data.user.user_metadata ?? {},
      };
    },
    createCustomer: async ({ userId, email }) => {
      const customer = await stripe.customers.create({
        email: email ?? undefined,
        metadata: { user_id: userId },
      });
      return customer.id;
    },
    writeCustomerId: async (userId, customerId, existingMetadata) => {
      const { error } = await admin.auth.admin.updateUserById(userId, {
        user_metadata: {
          ...existingMetadata,
          [STRIPE_CUSTOMER_METADATA_KEY]: customerId,
        },
      });
      if (error) {
        throw new Error(error.message);
      }
    },
  };
}
