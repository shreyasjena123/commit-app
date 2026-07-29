"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import CardSetupForm from "@/components/CardSetupForm";
import { addDays, todayInTimeZone } from "@/lib/dates";

export default function NewCyclePage() {
  const [zoneId, setZoneId] = useState("");
  const [stakeDollars, setStakeDollars] = useState(50);
  const [days, setDays] = useState(30);
  const [targetCheckins, setTargetCheckins] = useState(15);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [setupIntentId, setSetupIntentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/stripe/setup-intent", { method: "POST" })
      .then((res) => res.json())
      .then((body) => {
        setClientSecret(body.clientSecret);
        setSetupIntentId(body.setupIntentId);
      });
  }, []);

  async function handleCardSaved(paymentMethodId: string) {
    // Both dates are derived from the calendar day in the user's own timezone.
    // Using `new Date()` + toISOString() here silently shifted the start date
    // by a day for anyone west of UTC.
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const startDate = todayInTimeZone(timezone);
    const endDate = addDays(startDate, days - 1);

    const res = await fetch("/api/cycles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        stakeCents: Math.round(stakeDollars * 100),
        startDate,
        endDate,
        targetCheckins,
        timezone,
        stripeSetupIntentId: setupIntentId,
        stripePaymentMethodId: paymentMethodId,
      }),
    });

    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Failed to create cycle");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main>
      <h1>Start a commitment</h1>
      <label>
        Zone ID
        <input value={zoneId} onChange={(e) => setZoneId(e.target.value)} required />
      </label>
      <label>
        Stake ($)
        <input
          type="number"
          value={stakeDollars}
          onChange={(e) => setStakeDollars(Number(e.target.value))}
          min={1}
        />
      </label>
      <label>
        Duration (days)
        <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} min={1} />
      </label>
      <label>
        Target check-ins
        <input
          type="number"
          value={targetCheckins}
          onChange={(e) => setTargetCheckins(Number(e.target.value))}
          min={1}
        />
      </label>
      {clientSecret && <CardSetupForm clientSecret={clientSecret} onSaved={handleCardSaved} />}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
