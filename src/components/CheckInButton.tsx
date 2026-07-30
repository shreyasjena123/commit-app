"use client";

import { useState } from "react";

export default function CheckInButton({ cycleId }: { cycleId: string }) {
  const [status, setStatus] = useState<"idle" | "checking" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  function handleClick() {
    if (!navigator.geolocation) {
      setStatus("error");
      setMessage("Your browser doesn't support location access.");
      return;
    }

    setStatus("checking");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const res = await fetch("/api/checkins", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cycleId,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyMeters: position.coords.accuracy,
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(body.error);
          return;
        }
        setStatus("done");
        // The server re-resolves the cycle in the same request, so a check-in
        // that completes the target reports it here rather than leaving the
        // user waiting on the next cron run.
        const parts = [
          body.cycleStatus === "succeeded"
            ? "Checked in — that's your target. Commitment complete, your stake was never charged."
            : "Checked in!",
        ];
        // A coarse GPS reading no longer blocks the check-in; the server
        // returns it as a non-blocking note alongside the recorded row.
        if (typeof body.warning === "string" && body.warning) {
          parts.push(`Note: ${body.warning}`);
        }
        setMessage(parts.join(" "));
      },
      () => {
        setStatus("error");
        setMessage("Location access is required to check in. Please enable it and try again.");
      }
    );
  }

  return (
    <div>
      <button onClick={handleClick} disabled={status === "checking" || status === "done"}>
        {status === "checking" ? "Checking in..." : "Check In"}
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
