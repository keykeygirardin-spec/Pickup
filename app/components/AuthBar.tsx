"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  email: string | null;
};

export default function AuthBar({ email }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: draft,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setError(error.message);
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setBusy(false);
    }
  }

  if (email) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <div className="hidden sm:flex items-center gap-2 rounded-full bg-neutral-100 pl-3 pr-1 py-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-neutral-700">{email}</span>
          <button
            onClick={logout}
            disabled={busy}
            className="rounded-full bg-white px-3 py-0.5 text-xs font-medium text-neutral-700 shadow-sm hover:bg-neutral-50 disabled:opacity-50"
          >
            sign out
          </button>
        </div>
        <button
          onClick={logout}
          disabled={busy}
          className="sm:hidden rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-200 disabled:opacity-50"
        >
          sign out
        </button>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="px-2 text-emerald-700 font-medium">✉ check your email</span>
        <button
          onClick={() => {
            setSent(false);
            setDraft("");
          }}
          className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 hover:bg-neutral-200"
        >
          try again
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={sendLink} className="flex items-center gap-2 text-sm">
      <input
        type="email"
        required
        placeholder="you@example.com"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="w-48 sm:w-56 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm shadow-inner focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50"
      >
        {busy ? "…" : "send link"}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </form>
  );
}
