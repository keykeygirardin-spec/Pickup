import { NextResponse } from "next/server";
import { fetchPitches } from "@/lib/pitches";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const bboxStr = url.searchParams.get("bbox") ?? "";
  const parts = bboxStr.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return NextResponse.json({ error: "invalid bbox" }, { status: 400 });
  }
  const [s, w, n, e] = parts;
  // Reject absurdly large bboxes (degrees). At zoom 14 a viewport is well under 0.1°.
  if (n - s > 0.3 || e - w > 0.6) {
    return NextResponse.json({ pitches: [], note: "zoom in to see pitches" });
  }
  const pitches = await fetchPitches([s, w, n, e]);
  return NextResponse.json({ pitches });
}
