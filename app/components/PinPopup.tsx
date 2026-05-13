"use client";

import { useState } from "react";
import type { Pin } from "@/lib/db";
import { formatDistance, haversineKm, type LatLng } from "@/lib/distance";
import { formatDuration, formatStartTime } from "@/lib/time";

type Props = {
  pin: Pin;
  currentEmail: string | null;
  userPos: LatLng | null;
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
};

export default function PinPopup({
  pin,
  currentEmail,
  userPos,
  onClose,
  onChanged,
  onEdit,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const joined = !!currentEmail && pin.joiners.includes(currentEmail);
  const isOwner = currentEmail === pin.user_email;
  const distance = userPos ? haversineKm(userPos, { lat: pin.lat, lng: pin.lng }) : null;

  async function toggleJoin() {
    if (!currentEmail) return;
    setBusy(true);
    try {
      await fetch(`/api/pins/${pin.id}/join`, { method: joined ? "DELETE" : "POST" });
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function doDelete() {
    setBusy(true);
    try {
      await fetch(`/api/pins/${pin.id}`, { method: "DELETE" });
      onClose();
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="absolute top-20 right-4 z-[900] w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-white shadow-2xl border border-neutral-100 overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-neutral-100">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wider text-emerald-700 font-medium">
              ⚽ {pin.place ?? "football"}
            </div>
            <div className="mt-0.5 text-lg font-semibold text-neutral-900 leading-tight truncate">
              {pin.title}
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 h-7 w-7 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
            aria-label="close"
          >
            ✕
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-600">
          <span className="font-medium text-neutral-900">
            🕒 {formatStartTime(pin.start_at)}
          </span>
          <span className="text-neutral-300">·</span>
          <span>{pin.size}</span>
          <span className="text-neutral-300">·</span>
          <span>{formatDuration(pin.duration_minutes)}</span>
          {distance !== null && (
            <>
              <span className="text-neutral-300">·</span>
              <span>{formatDistance(distance)} away</span>
            </>
          )}
        </div>

        <div className="mt-1 text-xs text-neutral-500">
          by {isOwner ? "you" : pin.user_email}
        </div>

        <div
          className={
            "mt-2 inline-block text-xs font-medium rounded-full px-2.5 py-0.5 " +
            (pin.has_ball
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-amber-50 text-amber-800 border border-amber-200")
          }
        >
          {pin.has_ball ? "✓ ball provided" : "bring a ball"}
        </div>
      </div>

      <div className="px-5 py-3">
        <div className="text-sm font-medium text-neutral-900">
          {pin.joiners.length} {pin.joiners.length === 1 ? "person" : "people"} joined
        </div>
        {pin.joiners.length > 0 && (
          <ul className="mt-1.5 max-h-32 overflow-y-auto text-sm text-neutral-700 space-y-0.5">
            {pin.joiners.map((j) => (
              <li key={j} className="truncate">
                {j === currentEmail ? `${j} (you)` : j}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-5 pb-4 space-y-2">
        {isOwner ? (
          <>
            {confirmDelete ? (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2.5">
                <p className="text-xs text-red-800 mb-2">Delete this match?</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy}
                    className="flex-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 disabled:opacity-50"
                  >
                    cancel
                  </button>
                  <button
                    onClick={doDelete}
                    disabled={busy}
                    className="flex-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {busy ? "…" : "delete"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={onEdit}
                  disabled={busy}
                  className="flex-1 rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                >
                  edit
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy}
                  className="flex-1 rounded-full border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  delete
                </button>
              </div>
            )}
          </>
        ) : currentEmail ? (
          <button
            onClick={toggleJoin}
            disabled={busy}
            className={
              "w-full rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-50 " +
              (joined
                ? "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                : "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 active:bg-emerald-800")
            }
          >
            {busy ? "…" : joined ? "leave" : "join"}
          </button>
        ) : (
          <p className="text-center text-xs text-neutral-500 py-1">sign in to join</p>
        )}
      </div>
    </div>
  );
}
