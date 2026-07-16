import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if ("title" in body) data.title = body.title;
  if ("date" in body && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) data.date = body.date;
  if ("sticker" in body) data.sticker = body.sticker || "star";
  if ("memberId" in body) data.memberId = body.memberId || null;
  if ("enabled" in body) data.enabled = !!body.enabled;
  const countdown = await prisma.countdown.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(countdown);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.countdown.delete({ where: { id } });
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
