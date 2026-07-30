"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

function InnerForm({
  onSaved,
}: {
  onSaved: (paymentMethodId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const { error, setupIntent } = await stripe.confirmSetup({
      elements,
      redirect: "if_required",
    });

    setSubmitting(false);

    if (error) {
      setError(error.message ?? "Failed to save card");
      return;
    }
    if (setupIntent?.payment_method) {
      onSaved(setupIntent.payment_method as string);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting ? "Saving..." : "Save card"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}

export default function CardSetupForm({
  clientSecret,
  onSaved,
}: {
  clientSecret: string;
  onSaved: (paymentMethodId: string) => void;
}) {
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: "night",
          variables: {
            colorBackground: "#141414",
            colorText: "#f2f2f2",
            colorTextSecondary: "#8a8a8a",
            colorPrimary: "#3fb8a8",
            colorDanger: "#ff6467",
            borderRadius: "12px",
          },
          rules: {
            ".Input": {
              border: "1px solid #232323",
            },
          },
        },
      }}
    >
      <InnerForm onSaved={onSaved} />
    </Elements>
  );
}
