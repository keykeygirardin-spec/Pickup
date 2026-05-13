"use client";

import { useState } from "react";
import type { Pin } from "@/lib/db";
import { defaultStartInput, fromLocalInput, toLocalInput } from "@/lib/time";

type CreateProps = {
  mode: "create";
  lat: number;
  lng: number;
  place?: string;
};
type EditProps = {
  mode: "edit";
  pin: Pin;
};
type Props = (CreateProps | EditProps) & {
  onCancel: () => void;
  onSaved: () => void;
};

const SIZES = ["3v3", "4v4", "5v5", "6v6", "7v7", "11v11", "casual"];
const DURATIONS: { label: string; value: number }[] = [
  { label: "1 hr", value: 60 },
  { label: "1.5 hr", value: 90 },
  { label: "2 hrs", value: 120 },
  { label: "3 hrs", value: 180 },
];

export default function PinForm(props: Props) {
  const isEdit = props.mode === "edit";
  const initial = isEdit ? props.pin : null;

  const [title, setTitle] = useState(initial?.title ?? "");
  const [hasBall, setHasBall] = useState(initial?.has_ball ?? false);
  const [size, setSize] = useState<string>(initial?.size ?? "5v5");
  const [duration, setDuration] = useState<number>(initial?.duration_minutes ?? 60);
  const [startInput, setStartInput] = useState<string>(
    initial ? toLocalInput(new Date(initial.start_at)) : defaultStartInput(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const place = isEdit ? props.pin.place : props.place;
  const lat = isEdit ? props.pin.lat : props.lat;
  const lng = isEdit ? props.pin.lng : props.lng;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const start_at = fromLocalInput(startInput);
      if (!Number.isFinite(start_at)) {
        setError("invalid start time");
        return;
      }
      const url = isEdit ? `/api/pins/${props.pin.id}` : "/api/pins";
      const method = isEdit ? "PATCH" : "POST";
      const body = isEdit
        ? { title, has_ball: hasBall, start_at, duration_minutes: duration, size }
        : {
            lat,
            lng,
            activity: "football",
            title,
            has_ball: hasBall,
            start_at,
            duration_minutes: duration,
            size,
          };
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "failed to save");
        return;
      }
      props.onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-emerald-700">
            <span>⚽</span>
            <span>{isEdit ? "edit match" : "new pickup match"}</span>
          </div>
          <h2 className="mt-1 text-xl font-semibold text-neutral-900">
            {place ?? "Your spot"}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-400">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </p>
        </div>

        <label className="block text-sm font-medium text-neutral-700 mb-1.5">
          What's the plan?
        </label>
        <input
          required
          maxLength={80}
          placeholder="pickup 5v5"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
        />

        <label className="mt-4 block text-sm font-medium text-neutral-700 mb-1.5">
          Starts at
        </label>
        <input
          type="datetime-local"
          required
          value={startInput}
          onChange={(e) => setStartInput(e.target.value)}
          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
        />

        <label className="mt-4 block text-sm font-medium text-neutral-700 mb-1.5">
          Size
        </label>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setSize(s)}
              className={
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition " +
                (size === s
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")
              }
            >
              {s}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-sm font-medium text-neutral-700 mb-1.5">
          Duration
        </label>
        <div className="grid grid-cols-4 gap-2">
          {DURATIONS.map((t) => (
            <button
              type="button"
              key={t.value}
              onClick={() => setDuration(t.value)}
              className={
                "rounded-lg border px-2 py-1.5 text-sm font-medium transition " +
                (duration === t.value
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="mt-4 flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasBall}
            onChange={(e) => setHasBall(e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span className="text-sm text-neutral-700">I'm bringing a football</span>
        </label>

        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={props.onCancel}
            disabled={busy}
            className="rounded-full px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
          >
            cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? "saving…" : isEdit ? "save changes" : "drop pin"}
          </button>
        </div>
      </form>
    </div>
  );
}
