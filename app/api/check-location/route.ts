import { NextResponse } from "next/server";
import { checkLocation } from "@/lib/locationCheck";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json({ ok: false, reason: "invalid coordinates" }, { status: 400 });
  }
  const result = await checkLocation(lat, lng);
  return NextResponse.json(result);
}
