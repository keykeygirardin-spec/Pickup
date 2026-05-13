"use client";

import { useEffect } from "react";

type Props = {
  message: string;
  variant?: "error" | "info";
  onDismiss: () => void;
  durationMs?: number;
};

export default function Toast({ message, variant = "info", onDismiss, durationMs = 3500 }: Props) {
  useEffect(() => {
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [onDismiss, durationMs]);

  const styles =
    variant === "error"
      ? "bg-red-50 border-red-200 text-red-800"
      : "bg-emerald-50 border-emerald-200 text-emerald-800";

  return (
    <div className="pointer-events-none fixed top-16 left-1/2 z-[1100] -translate-x-1/2 px-4">
      <div
        className={
          "pointer-events-auto flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-lg " +
          styles
        }
        role="alert"
      >
        <span>{message}</span>
        <button
          onClick={onDismiss}
          className="ml-2 opacity-60 hover:opacity-100"
          aria-label="dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
