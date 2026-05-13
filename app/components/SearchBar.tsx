"use client";

import { useEffect, useRef, useState } from "react";

type Result = {
  lat: number;
  lng: number;
  display_name: string;
  name?: string;
  category?: string;
  type?: string;
};

type Props = {
  onSelect: (lat: number, lng: number, label: string) => void;
};

function categoryBadge(r: Result): string | null {
  if (r.category === "leisure" && (r.type === "pitch" || r.type === "stadium" || r.type === "sports_centre"))
    return "⚽";
  if (r.category === "leisure" && r.type === "park") return "🌳";
  if (r.category === "boundary" || r.category === "place") return "📍";
  return null;
}

export default function SearchBar({ onSelect }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!q.trim()) {
      setResults([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = (await res.json()) as { results: Result[] };
          setResults(data.results);
        }
      } finally {
        setBusy(false);
      }
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q]);

  function select(r: Result) {
    const label = r.name || r.display_name.split(",")[0];
    onSelect(r.lat, r.lng, label);
    setQ(label);
    setOpen(false);
  }

  return (
    <div className="relative w-[22rem] max-w-[calc(100vw-2rem)]">
      <div className="flex items-center rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 pl-4 pr-2 py-1.5">
        <span className="text-neutral-400 mr-2">🔍</span>
        <input
          type="search"
          placeholder="Search a stadium, park, or city…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-neutral-400"
        />
        {q && (
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQ("");
              setResults([]);
            }}
            className="ml-1 h-6 w-6 rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 text-xs"
            aria-label="clear"
          >
            ✕
          </button>
        )}
      </div>

      {open && q.trim() && (
        <ul className="absolute left-0 right-0 mt-1 max-h-80 overflow-y-auto rounded-xl bg-white border border-neutral-100 shadow-lg z-[1000]">
          {busy && results.length === 0 && (
            <li className="px-4 py-3 text-xs text-neutral-500">searching…</li>
          )}
          {!busy && results.length === 0 && (
            <li className="px-4 py-3 text-xs text-neutral-500">no matches</li>
          )}
          {results.map((r, i) => {
            const badge = categoryBadge(r);
            const primary = r.name || r.display_name.split(",")[0];
            return (
              <li key={i}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(r)}
                  className="w-full text-left px-4 py-2 hover:bg-emerald-50 flex items-start gap-2"
                >
                  {badge && <span className="mt-0.5">{badge}</span>}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-neutral-900 truncate">
                      {primary}
                    </div>
                    <div className="text-xs text-neutral-500 truncate">
                      {r.display_name}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
