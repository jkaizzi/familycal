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
  if ("name" in body && String(body.name).trim()) data.name = String(body.name).trim();
  if ("memberId" in body) data.memberId = body.memberId || null;
  if ("days" in body && Array.isArray(body.days)) data.days = JSON.stringify(body.days);
  if ("start" in body) data.start = body.start;
  if ("end" in body) data.end = body.end;
  if ("steps" in body && Array.isArray(body.steps)) data.steps = JSON.stringify(body.steps);
  if ("enabled" in body) data.enabled = !!body.enabled;
  const routine = await prisma.routine.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(routine);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.routine.delete({ where: { id } });
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
