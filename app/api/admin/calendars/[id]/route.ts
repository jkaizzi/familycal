import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { clearCalendarCache } from "@/lib/calendar";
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
  if ("name" in body) data.name = body.name;
  if ("memberId" in body) data.memberId = body.memberId || null;
  if ("isImportant" in body) data.isImportant = !!body.isImportant;
  if ("enabled" in body) data.enabled = !!body.enabled;
  if ("isSchool" in body) data.isSchool = !!body.isSchool;
  const config = await prisma.calendarConfig.update({ where: { id }, data });
  clearCalendarCache();
  notifyDisplay();
  return NextResponse.json(config);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.calendarConfig.delete({ where: { id } });
  clearCalendarCache();
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
