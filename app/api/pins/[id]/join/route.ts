import { NextResponse } from "next/server";
import { joinPin, leavePin } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const pin = await joinPin(ctx.params.id);
  if (!pin) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ pin });
}

export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  const pin = await leavePin(ctx.params.id);
  if (!pin) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ pin });
}
