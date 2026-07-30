"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const ZonePicker = dynamic(() => import("@/components/ZonePicker"), { ssr: false });

export default function NewZonePage() {
  const [name, setName] = useState("");
  const [radiusMeters, setRadiusMeters] = useState(100);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!point) {
      setError("Click the map to drop a pin for your zone.");
      return;
    }
    const res = await fetch("/api/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, lat: point.lat, lng: point.lng, radiusMeters }),
    });
    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Failed to create zone");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Set up a zone</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Zone name (e.g. Main Street Gym)"
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <label className="flex flex-col gap-1.5 text-sm text-text2">
          Radius (meters)
          <input
            type="number"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(Number(e.target.value))}
            min={10}
            className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
          />
        </label>
        <div className="rounded-2xl overflow-hidden border border-line">
          <ZonePicker onChange={setPoint} radiusMeters={radiusMeters} />
        </div>
        <button
          type="submit"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm"
        >
          Save zone
        </button>
      </form>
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
