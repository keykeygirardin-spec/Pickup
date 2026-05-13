import { NextResponse } from "next/server";
import {
  ALLOWED_DURATIONS,
  ALLOWED_SIZES,
  createPin,
  listActivePins,
} from "@/lib/db";
import { checkLocation } from "@/lib/locationCheck";

export const dynamic = "force-dynamic";

export async function GET() {
  const pins = await listActivePins();
  return NextResponse.json({ pins });
}

const ALLOWED_ACTIVITIES = new Set(["football"]);
const DURATION_SET = new Set<number>(ALLOWED_DURATIONS as readonly number[]);
const SIZE_SET = new Set<string>(ALLOWED_SIZES as readonly string[]);

const MAX_FUTURE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PAST_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | {
        lat?: number;
        lng?: number;
        activity?: string;
        title?: string;
        has_ball?: boolean;
        start_at?: number;
        duration_minutes?: number;
        size?: string;
      }
    | null;

  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  const { lat, lng, activity, title, has_ball, start_at, duration_minutes, size } = body;

  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ error: "invalid coordinates" }, { status: 400 });
  }
  if (!activity || !ALLOWED_ACTIVITIES.has(activity)) {
    return NextResponse.json({ error: "invalid activity" }, { status: 400 });
  }
  if (!title || title.length > 80) {
    return NextResponse.json({ error: "invalid title" }, { status: 400 });
  }
  if (typeof has_ball !== "boolean") {
    return NextResponse.json({ error: "invalid has_ball" }, { status: 400 });
  }
  if (typeof start_at !== "number" || !Number.isFinite(start_at)) {
    return NextResponse.json({ error: "invalid start time" }, { status: 400 });
  }
  const now = Date.now();
  if (start_at > now + MAX_FUTURE_MS || start_at < now - MAX_PAST_MS) {
    return NextResponse.json({ error: "start time out of range" }, { status: 400 });
  }
  if (typeof duration_minutes !== "number" || !DURATION_SET.has(duration_minutes)) {
    return NextResponse.json({ error: "invalid duration" }, { status: 400 });
  }
  if (typeof size !== "string" || !SIZE_SET.has(size)) {
    return NextResponse.json({ error: "invalid size" }, { status: 400 });
  }

  const loc = await checkLocation(lat, lng);
  if (!loc.ok) return NextResponse.json({ error: loc.reason }, { status: 400 });

  const result = await createPin({
    lat,
    lng,
    activity,
    title: title.trim(),
    has_ball,
    place: loc.place,
    start_at,
    duration_minutes,
    size,
  });
  if (!result.ok) {
    const status = result.reason === "not authenticated" ? 401 : 400;
    return NextResponse.json({ error: result.reason }, { status });
  }
  return NextResponse.json({ pin: result.pin });
}
