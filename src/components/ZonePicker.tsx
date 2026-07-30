"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Leaflet's default marker icon paths break under bundlers like webpack/Next.js
// because they reference relative image URLs that don't resolve. Point them at
// a CDN instead of shipping/wiring local marker image assets.
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface ZonePickerProps {
  onChange: (point: { lat: number; lng: number }) => void;
  radiusMeters: number;
}

function ClickCapture({ onClick }: { onClick: (point: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      onClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function ZonePicker({ onChange, radiusMeters }: ZonePickerProps) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);

  function handleClick(p: { lat: number; lng: number }) {
    setPoint(p);
    onChange(p);
  }

  return (
    <MapContainer center={[40.7128, -74.006]} zoom={15} style={{ height: 400, width: "100%" }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ClickCapture onClick={handleClick} />
      {point && (
        <>
          <Marker position={[point.lat, point.lng]} />
          <Circle center={[point.lat, point.lng]} radius={radiusMeters} />
        </>
      )}
    </MapContainer>
  );
}
