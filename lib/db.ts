import { createClient } from "@/lib/supabase/server";

// Supabase-backed data layer. All reads/writes go through the server client,
// which inherits the user's auth cookies so RLS policies apply.

export type Pin = {
  id: string;
  user_email: string;
  lat: number;
  lng: number;
  activity: string;
  title: string;
  has_ball: boolean;
  place?: string;
  start_at: number; // ms epoch
  duration_minutes: number;
  size: string;
  expires_at: number; // ms epoch
  created_at: number; // ms epoch
  joiners: string[];
};

export const ALLOWED_SIZES = ["3v3", "4v4", "5v5", "6v6", "7v7", "11v11", "casual"] as const;
export const ALLOWED_DURATIONS = [60, 90, 120, 180] as const;

type PinRow = {
  id: string;
  user_email: string;
  lat: number;
  lng: number;
  activity: string;
  title: string;
  has_ball: boolean;
  place: string | null;
  start_at: string;
  duration_minutes: number;
  size: string;
  expires_at: string;
  created_at: string;
  pin_joins?: { user_email: string }[];
};

function rowToPin(row: PinRow): Pin {
  return {
    id: row.id,
    user_email: row.user_email,
    lat: row.lat,
    lng: row.lng,
    activity: row.activity,
    title: row.title,
    has_ball: row.has_ball,
    place: row.place ?? undefined,
    size: row.size,
    duration_minutes: row.duration_minutes,
    start_at: new Date(row.start_at).getTime(),
    expires_at: new Date(row.expires_at).getTime(),
    created_at: new Date(row.created_at).getTime(),
    joiners: (row.pin_joins ?? []).map((j) => j.user_email),
  };
}

export async function listActivePins(): Promise<Pin[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("pins")
    .select("*, pin_joins ( user_email )")
    .gt("expires_at", new Date().toISOString())
    .order("start_at", { ascending: true });
  if (error || !data) return [];
  return (data as PinRow[]).map(rowToPin);
}

export async function getPin(id: string): Promise<Pin | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("pins")
    .select("*, pin_joins ( user_email )")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return rowToPin(data as PinRow);
}

export async function createPin(input: {
  lat: number;
  lng: number;
  activity: string;
  title: string;
  has_ball: boolean;
  place?: string;
  start_at: number;
  duration_minutes: number;
  size: string;
}): Promise<{ ok: true; pin: Pin } | { ok: false; reason: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return { ok: false, reason: "not authenticated" };

  const expiresMs = input.start_at + input.duration_minutes * 60_000;

  const { data, error } = await supabase
    .from("pins")
    .insert({
      user_id: user.id,
      user_email: user.email,
      lat: input.lat,
      lng: input.lng,
      activity: input.activity,
      title: input.title,
      has_ball: input.has_ball,
      place: input.place ?? null,
      size: input.size,
      duration_minutes: input.duration_minutes,
      start_at: new Date(input.start_at).toISOString(),
      expires_at: new Date(expiresMs).toISOString(),
    })
    .select("*, pin_joins ( user_email )")
    .single();
  if (error || !data) return { ok: false, reason: error?.message ?? "insert failed" };
  return { ok: true, pin: rowToPin(data as PinRow) };
}

export type PinPatch = {
  title?: string;
  has_ball?: boolean;
  start_at?: number;
  duration_minutes?: number;
  size?: string;
};

export async function updatePin(
  id: string,
  patch: PinPatch,
): Promise<{ ok: true; pin: Pin } | { ok: false; reason: "not_found" | "forbidden" }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "forbidden" };

  // Fetch first to decide between not_found and forbidden, and to recompute expires_at.
  const { data: existing } = await supabase
    .from("pins")
    .select("user_id, start_at, duration_minutes")
    .eq("id", id)
    .maybeSingle();
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.user_id !== user.id) return { ok: false, reason: "forbidden" };

  const newStart = patch.start_at ?? new Date(existing.start_at).getTime();
  const newDuration = patch.duration_minutes ?? existing.duration_minutes;
  const newExpires = newStart + newDuration * 60_000;

  const updateBody: Record<string, unknown> = {
    expires_at: new Date(newExpires).toISOString(),
  };
  if (patch.title !== undefined) updateBody.title = patch.title;
  if (patch.has_ball !== undefined) updateBody.has_ball = patch.has_ball;
  if (patch.start_at !== undefined) updateBody.start_at = new Date(patch.start_at).toISOString();
  if (patch.duration_minutes !== undefined) updateBody.duration_minutes = patch.duration_minutes;
  if (patch.size !== undefined) updateBody.size = patch.size;

  const { data, error } = await supabase
    .from("pins")
    .update(updateBody)
    .eq("id", id)
    .select("*, pin_joins ( user_email )")
    .single();
  if (error || !data) return { ok: false, reason: "forbidden" };
  return { ok: true, pin: rowToPin(data as PinRow) };
}

export async function deletePin(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "forbidden" }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "forbidden" };

  const { data: existing } = await supabase
    .from("pins")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.user_id !== user.id) return { ok: false, reason: "forbidden" };

  const { error } = await supabase.from("pins").delete().eq("id", id);
  if (error) return { ok: false, reason: "forbidden" };
  return { ok: true };
}

export async function joinPin(id: string): Promise<Pin | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return null;

  // Upsert-style: ignore conflict if already joined.
  await supabase
    .from("pin_joins")
    .insert({ pin_id: id, user_id: user.id, user_email: user.email });
  // Ignore unique-violation errors — they just mean the user already joined.

  return getPin(id);
}

export async function leavePin(id: string): Promise<Pin | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  await supabase.from("pin_joins").delete().eq("pin_id", id).eq("user_id", user.id);
  return getPin(id);
}
