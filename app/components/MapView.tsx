"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Polygon, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import type { Pitch } from "@/lib/pitches";

export type PinMarker = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  activity: string;
  has_ball: boolean;
};

export type Bbox = [number, number, number, number]; // s, w, n, e

type Props = {
  pins: PinMarker[];
  pitches: Pitch[];
  center: [number, number];
  recenterKey: number;
  onMapClick: (lat: number, lng: number) => void;
  onMarkerClick: (id: string) => void;
  onViewportChange: (bbox: Bbox, zoom: number) => void;
};

function buildIcon(hasBall: boolean): L.DivIcon {
  const ring = hasBall ? "#059669" : "#d97706";
  const bg = hasBall ? "#ecfdf5" : "#fffbeb";
  const html = `
    <div style="
      width:36px;height:36px;border-radius:9999px;
      background:${bg};border:2px solid ${ring};
      box-shadow:0 4px 10px rgba(0,0,0,0.18);
      display:flex;align-items:center;justify-content:center;
      font-size:20px;line-height:1;">
      ⚽
    </div>`;
  return L.divIcon({
    html,
    className: "pickup-marker",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

function ClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ center, k }: { center: [number, number]; k: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, Math.max(map.getZoom(), 14));
  }, [k, center, map]);
  return null;
}

function ViewportEmitter({
  onChange,
}: {
  onChange: (bbox: Bbox, zoom: number) => void;
}) {
  const map = useMap();
  useEffect(() => {
    const fire = () => {
      const b = map.getBounds();
      onChange(
        [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
        map.getZoom(),
      );
    };
    fire(); // initial
    map.on("moveend", fire);
    map.on("zoomend", fire);
    return () => {
      map.off("moveend", fire);
      map.off("zoomend", fire);
    };
  }, [map, onChange]);
  return null;
}

const PITCH_STYLE = {
  color: "#059669",
  weight: 1.5,
  fillColor: "#10b981",
  fillOpacity: 0.22,
};

export default function MapView({
  pins,
  pitches,
  center,
  recenterKey,
  onMapClick,
  onMarkerClick,
  onViewportChange,
}: Props) {
  const iconWithBall = useMemo(() => buildIcon(true), []);
  const iconNoBall = useMemo(() => buildIcon(false), []);

  return (
    <MapContainer center={center} zoom={13} className="h-full w-full" zoomControl={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onMapClick={onMapClick} />
      <Recenter center={center} k={recenterKey} />
      <ViewportEmitter onChange={onViewportChange} />

      {pitches.map((p) => (
        <Polygon
          key={p.id}
          positions={p.polygon}
          pathOptions={PITCH_STYLE}
          interactive={false}
        />
      ))}

      {pins.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={p.has_ball ? iconWithBall : iconNoBall}
          eventHandlers={{ click: () => onMarkerClick(p.id) }}
        />
      ))}
    </MapContainer>
  );
}
