import { NextResponse } from "next/server";
import {
  ALLOWED_DURATIONS,
  ALLOWED_SIZES,
  deletePin,
  getPin,
  type PinPatch,
  updatePin,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const DURATION_SET = new Set<number>(ALLOWED_DURATIONS as readonly number[]);
const SIZE_SET = new Set<string>(ALLOWED_SIZES as readonly string[]);
const MAX_FUTURE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PAST_MS = 60 * 60 * 1000;

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const pin = await getPin(ctx.params.id);
  if (!pin) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ pin });
}

export async function PATCH(req: Request, ctx: { params: { id: string } }) {
  const body = (await req.json().catch(() => null)) as PinPatch | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const patch: PinPatch = {};
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title || body.title.length > 80) {
      return NextResponse.json({ error: "invalid title" }, { status: 400 });
    }
    patch.title = body.title.trim();
  }
  if (body.has_ball !== undefined) {
    if (typeof body.has_ball !== "boolean") {
      return NextResponse.json({ error: "invalid has_ball" }, { status: 400 });
    }
    patch.has_ball = body.has_ball;
  }
  if (body.start_at !== undefined) {
    if (typeof body.start_at !== "number" || !Number.isFinite(body.start_at)) {
      return NextResponse.json({ error: "invalid start time" }, { status: 400 });
    }
    const now = Date.now();
    if (body.start_at > now + MAX_FUTURE_MS || body.start_at < now - MAX_PAST_MS) {
      return NextResponse.json({ error: "start time out of range" }, { status: 400 });
    }
    patch.start_at = body.start_at;
  }
  if (body.duration_minutes !== undefined) {
    if (typeof body.duration_minutes !== "number" || !DURATION_SET.has(body.duration_minutes)) {
      return NextResponse.json({ error: "invalid duration" }, { status: 400 });
    }
    patch.duration_minutes = body.duration_minutes;
  }
  if (body.size !== undefined) {
    if (typeof body.size !== "string" || !SIZE_SET.has(body.size)) {
      return NextResponse.json({ error: "invalid size" }, { status: 400 });
    }
    patch.size = body.size;
  }

  const result = await updatePin(ctx.params.id, patch);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 403;
    return NextResponse.json({ error: result.reason }, { status });
  }
  return NextResponse.json({ pin: result.pin });
}

export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  const result = await deletePin(ctx.params.id);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 403;
    return NextResponse.json({ error: result.reason }, { status });
  }
  return NextResponse.json({ ok: true });
}
