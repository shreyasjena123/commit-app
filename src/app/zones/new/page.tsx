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
    <main>
      <h1>Set up a zone</h1>
      <form onSubmit={handleSubmit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Zone name (e.g. Main Street Gym)"
          required
        />
        <label>
          Radius (meters)
          <input
            type="number"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(Number(e.target.value))}
            min={10}
          />
        </label>
        <ZonePicker onChange={setPoint} radiusMeters={radiusMeters} />
        <button type="submit">Save zone</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
