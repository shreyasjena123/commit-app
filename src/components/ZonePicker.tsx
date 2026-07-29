"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";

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
    <MapContainer center={[40.7128, -74.006]} zoom={15} style={{ height: 400 }}>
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
