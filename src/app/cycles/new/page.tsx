"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import CardSetupForm from "@/components/CardSetupForm";
import { addDays, todayInTimeZone } from "@/lib/dates";
import type { ZoneRow } from "@/types/db";

export default function NewCyclePage() {
  const [zones, setZones] = useState<ZoneRow[] | null>(null);
  const [zoneId, setZoneId] = useState("");
  const [stakeDollars, setStakeDollars] = useState(50);
  const [days, setDays] = useState(30);
  const [targetCheckins, setTargetCheckins] = useState(15);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [setupIntentId, setSetupIntentId] = useState<string | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Load the user's own zones so they can pick one by name. Previously this
  // was a raw UUID text field, which no real user could fill in.
  useEffect(() => {
    let cancelled = false;

    async function loadZones() {
      try {
        const res = await fetch("/api/zones");
        if (!res.ok) throw new Error(`Zones request failed (${res.status})`);
        const body = await res.json();
        if (cancelled) return;
        const loaded: ZoneRow[] = body.zones ?? [];
        setZones(loaded);
        if (loaded.length > 0) setZoneId(loaded[0].id);
      } catch {
        if (!cancelled) {
          setZones([]);
          setSetupError("We couldn't load your zones. Please refresh and try again.");
        }
      }
    }

    loadZones();
    return () => {
      cancelled = true;
    };
  }, []);

  // Without error handling here, a failed SetupIntent request left the page
  // permanently blank — no card form, no explanation.
  useEffect(() => {
    let cancelled = false;

    async function loadSetupIntent() {
      try {
        const res = await fetch("/api/stripe/setup-intent", { method: "POST" });
        if (!res.ok) throw new Error(`SetupIntent request failed (${res.status})`);
        const body = await res.json();
        if (cancelled) return;
        if (!body.clientSecret) throw new Error("SetupIntent response had no client secret");
        setClientSecret(body.clientSecret);
        setSetupIntentId(body.setupIntentId);
      } catch {
        if (!cancelled) {
          setSetupError(
            "We couldn't start card setup. Please refresh and try again — no card was saved and nothing was charged."
          );
        }
      }
    }

    loadSetupIntent();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCardSaved(paymentMethodId: string) {
    setError(null);

    if (!zoneId) {
      setError("Pick a zone before starting your commitment.");
      return;
    }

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
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Failed to create cycle");
      return;
    }
    router.push("/dashboard");
  }

  const hasZones = zones !== null && zones.length > 0;

  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Start a commitment</h1>

      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Zone
        {zones === null ? (
          <span className="text-muted">Loading your zones…</span>
        ) : hasZones ? (
          <select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            required
            className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
          >
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name} ({zone.radius_meters}m)
              </option>
            ))}
          </select>
        ) : (
          <span className="text-muted">You don&apos;t have any zones yet.</span>
        )}
      </label>

      <a href="/zones/new" className="text-accent text-sm hover:underline -mt-2">
        {hasZones ? "Set up another zone" : "Set up your first zone"}
      </a>

      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Stake ($)
        <input
          type="number"
          value={stakeDollars}
          onChange={(e) => setStakeDollars(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Duration (days)
        <input
          type="number"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Target check-ins
        <input
          type="number"
          value={targetCheckins}
          onChange={(e) => setTargetCheckins(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>

      {setupError && (
        <p role="alert" className="text-sm text-red-400">
          {setupError}
        </p>
      )}

      {hasZones && clientSecret && (
        <CardSetupForm clientSecret={clientSecret} onSaved={handleCardSaved} />
      )}
      {hasZones && !clientSecret && !setupError && (
        <p className="text-sm text-muted">Loading card setup…</p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      <a href="/dashboard" className="text-accent text-sm hover:underline">
        Back to dashboard
      </a>
    </main>
  );
}
