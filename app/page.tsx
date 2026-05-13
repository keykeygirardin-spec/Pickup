"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import nextDynamic from "next/dynamic";
import AuthBar from "./components/AuthBar";
import MatchesList from "./components/MatchesList";
import PinForm from "./components/PinForm";
import PinPopup from "./components/PinPopup";
import SearchBar from "./components/SearchBar";
import Toast from "./components/Toast";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import type { Pin } from "@/lib/db";
import type { LatLng } from "@/lib/distance";
import type { Pitch } from "@/lib/pitches";
import type { Bbox } from "./components/MapView";

const MapView = nextDynamic(() => import("./components/MapView"), { ssr: false });

const DEFAULT_CENTER: [number, number] = [52.520008, 13.404954]; // Berlin

type ToastState = { message: string; variant: "error" | "info" } | null;
type NewLoc = { lat: number; lng: number; place?: string };

export default function Page() {
  const supabase = useMemo(() => createSupabaseClient(), []);

  const [email, setEmail] = useState<string | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingPin, setEditingPin] = useState<Pin | null>(null);
  const [newLoc, setNewLoc] = useState<NewLoc | null>(null);
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [recenterKey, setRecenterKey] = useState(0);
  const [checking, setChecking] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [bbox, setBbox] = useState<Bbox | null>(null);
  const [userPos, setUserPos] = useState<LatLng | null>(null);

  const pitchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPitchKey = useRef<string>("");
  const geolocated = useRef(false);

  const PITCH_MIN_ZOOM = 14;

  const refreshPins = useCallback(async () => {
    const res = await fetch("/api/pins", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { pins: Pin[] };
      setPins(data.pins);
    }
  }, []);

  // Auth: read current session, subscribe to changes.
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setEmail(data.session?.user?.email ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? null);
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Pins: initial load + Supabase Realtime subscription on pins + pin_joins.
  // Realtime broadcasts INSERT/UPDATE/DELETE; on any change we refetch the
  // full active set so joiner arrays stay consistent.
  useEffect(() => {
    refreshPins();
    const channel = supabase
      .channel("pickup-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pins" },
        () => refreshPins(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pin_joins" },
        () => refreshPins(),
      )
      .subscribe();
    // Safety-net poll in case the websocket drops.
    const id = setInterval(refreshPins, 30_000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(id);
    };
  }, [supabase, refreshPins]);

  // Auto-geolocate on first load.
  useEffect(() => {
    if (geolocated.current) return;
    geolocated.current = true;
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(p);
        setCenter([p.lat, p.lng]);
        setRecenterKey((k) => k + 1);
      },
      () => {
        // silent — user declined or it timed out; keep default center
      },
      { enableHighAccuracy: false, timeout: 4000 },
    );
  }, []);

  // Surface auth errors from the magic-link callback.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("auth_error");
    if (err) {
      setToast({ message: `sign-in failed: ${err}`, variant: "error" });
      const url = new URL(window.location.href);
      url.searchParams.delete("auth_error");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedId) ?? null,
    [pins, selectedId],
  );

  const onViewportChange = useCallback((b: Bbox, zoom: number) => {
    setBbox(b);
    if (pitchDebounce.current) clearTimeout(pitchDebounce.current);
    if (zoom < PITCH_MIN_ZOOM) {
      setPitches([]);
      lastPitchKey.current = "";
      return;
    }
    pitchDebounce.current = setTimeout(async () => {
      const q = b.map((n) => Math.round(n * 2000) / 2000).join(",");
      if (q === lastPitchKey.current) return;
      lastPitchKey.current = q;
      try {
        const res = await fetch(`/api/pitches?bbox=${b.join(",")}`);
        if (res.ok) {
          const data = (await res.json()) as { pitches: Pitch[] };
          setPitches(data.pitches ?? []);
        }
      } catch {
        // overlay is nice-to-have
      }
    }, 600);
  }, []);

  function flyTo(lat: number, lng: number) {
    setCenter([lat, lng]);
    setRecenterKey((k) => k + 1);
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setToast({ message: "your browser doesn't support geolocation", variant: "error" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(p);
        flyTo(p.lat, p.lng);
      },
      () => setToast({ message: "couldn't get your location", variant: "error" }),
      { enableHighAccuracy: true, timeout: 5000 },
    );
  }

  async function onMapClick(lat: number, lng: number) {
    if (!email) {
      setToast({ message: "sign in to drop a pin", variant: "error" });
      return;
    }
    if (checking) return;
    setChecking(true);
    try {
      const res = await fetch(
        `/api/check-location?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      );
      const data = (await res.json()) as
        | { ok: true; place?: string; kind?: string }
        | { ok: false; reason: string };
      if (!data.ok) {
        setToast({ message: data.reason, variant: "error" });
        return;
      }
      setNewLoc({ lat, lng, place: data.place });
    } catch {
      setToast({ message: "couldn't reach map data — try again", variant: "error" });
    } finally {
      setChecking(false);
    }
  }

  function onSelectFromList(pinId: string) {
    setSelectedId(pinId);
    const p = pins.find((x) => x.id === pinId);
    if (p) flyTo(p.lat, p.lng);
  }

  return (
    <div className="relative h-full w-full bg-neutral-100">
      <div className="absolute top-3 left-3 right-3 z-[800] flex items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 pl-3 pr-3 py-1.5 flex items-center gap-2">
          <span className="text-xl leading-none">⚽</span>
          <span className="font-bold tracking-tight text-neutral-900">pickup</span>
        </div>

        <div className="pointer-events-auto hidden md:block">
          <SearchBar onSelect={(lat, lng) => flyTo(lat, lng)} />
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={useMyLocation}
            className="rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-white"
            title="center map on your location"
          >
            📍 <span className="hidden sm:inline">my location</span>
          </button>
          <div className="rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 px-2 py-1">
            <AuthBar email={email} />
          </div>
        </div>
      </div>

      <div className="md:hidden absolute top-16 left-3 right-3 z-[800] pointer-events-auto">
        <SearchBar onSelect={(lat, lng) => flyTo(lat, lng)} />
      </div>

      <div className="hidden md:block absolute top-16 left-3 z-[800]">
        <MatchesList
          pins={pins}
          bbox={bbox}
          userPos={userPos}
          onSelect={onSelectFromList}
        />
      </div>

      {checking && (
        <div className="absolute top-28 md:top-16 left-1/2 z-[1100] -translate-x-1/2 rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 px-4 py-1.5 text-sm text-neutral-700 flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          checking spot…
        </div>
      )}

      <div className="absolute inset-0">
        <MapView
          pins={pins.map((p) => ({
            id: p.id,
            lat: p.lat,
            lng: p.lng,
            title: p.title,
            activity: p.activity,
            has_ball: p.has_ball,
          }))}
          pitches={pitches}
          center={center}
          recenterKey={recenterKey}
          onMapClick={onMapClick}
          onMarkerClick={(id) => setSelectedId(id)}
          onViewportChange={onViewportChange}
        />
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[800] flex items-center gap-2 rounded-full bg-white/95 backdrop-blur shadow-md border border-neutral-100 px-4 py-1.5 text-xs text-neutral-600">
        <span>
          {pins.length} active {pins.length === 1 ? "match" : "matches"}
        </span>
        <span className="text-neutral-300">·</span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-3 rounded-sm bg-emerald-500/40 border border-emerald-600" />
          {pitches.length} soccer {pitches.length === 1 ? "field" : "fields"} in view
        </span>
      </div>

      {selectedPin && (
        <PinPopup
          pin={selectedPin}
          currentEmail={email}
          userPos={userPos}
          onClose={() => setSelectedId(null)}
          onChanged={refreshPins}
          onEdit={() => {
            setEditingPin(selectedPin);
            setSelectedId(null);
          }}
        />
      )}

      {newLoc && (
        <PinForm
          mode="create"
          lat={newLoc.lat}
          lng={newLoc.lng}
          place={newLoc.place}
          onCancel={() => setNewLoc(null)}
          onSaved={() => {
            setNewLoc(null);
            refreshPins();
            setToast({ message: "pin dropped — others can now join", variant: "info" });
          }}
        />
      )}

      {editingPin && (
        <PinForm
          mode="edit"
          pin={editingPin}
          onCancel={() => setEditingPin(null)}
          onSaved={() => {
            setEditingPin(null);
            refreshPins();
            setToast({ message: "match updated", variant: "info" });
          }}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
