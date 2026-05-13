"use client";

import { useMemo, useState } from "react";
import type { Pin } from "@/lib/db";
import { formatDistance, haversineKm, type LatLng } from "@/lib/distance";
import { formatStartTime } from "@/lib/time";

type Props = {
  pins: Pin[];
  bbox: [number, number, number, number] | null; // s, w, n, e
  userPos: LatLng | null;
  onSelect: (pinId: string) => void;
};

function inBbox(p: Pin, b: [number, number, number, number]): boolean {
  const [s, w, n, e] = b;
  return p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e;
}

export default function MatchesList({ pins, bbox, userPos, onSelect }: Props) {
  const [collapsed, setCollapsed] = useState(false);

  const visible = useMemo(() => {
    const filtered = bbox ? pins.filter((p) => inBbox(p, bbox)) : pins;
    return filtered
      .map((p) => ({
        pin: p,
        distance: userPos ? haversineKm(userPos, { lat: p.lat, lng: p.lng }) : null,
      }))
      .sort((a, b) => a.pin.start_at - b.pin.start_at);
  }, [pins, bbox, userPos]);

  return (
    <div
      className={
        "pointer-events-auto rounded-2xl bg-white/95 backdrop-blur shadow-md border border-neutral-100 overflow-hidden flex flex-col " +
        (collapsed ? "w-[12rem]" : "w-[20rem] max-w-[calc(100vw-2rem)]")
      }
    >
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center justify-between px-4 py-2.5 hover:bg-neutral-50"
        aria-label={collapsed ? "expand list" : "collapse list"}
      >
        <span className="text-sm font-semibold text-neutral-900">
          {visible.length} {visible.length === 1 ? "match" : "matches"} in view
        </span>
        <span className="text-neutral-400 text-xs">{collapsed ? "▸" : "▾"}</span>
      </button>

      {!collapsed && (
        <ul className="overflow-y-auto max-h-[60vh] divide-y divide-neutral-100">
          {visible.length === 0 && (
            <li className="px-4 py-6 text-center text-xs text-neutral-500">
              no matches in view —<br />pan around or drop a pin
            </li>
          )}
          {visible.map(({ pin, distance }) => (
            <li key={pin.id}>
              <button
                onClick={() => onSelect(pin.id)}
                className="w-full text-left px-4 py-3 hover:bg-emerald-50/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-neutral-900 truncate">
                    {pin.title}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-emerald-700">
                    {pin.size}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-neutral-600 truncate">
                  ⚽ {pin.place ?? "football"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-500">
                  <span className="font-medium text-neutral-700">
                    🕒 {formatStartTime(pin.start_at)}
                  </span>
                  {distance !== null && (
                    <>
                      <span className="text-neutral-300">·</span>
                      <span>{formatDistance(distance)}</span>
                    </>
                  )}
                  <span className="text-neutral-300">·</span>
                  <span>{pin.joiners.length} joined</span>
                  {pin.has_ball && (
                    <>
                      <span className="text-neutral-300">·</span>
                      <span className="text-emerald-700">ball ✓</span>
                    </>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
