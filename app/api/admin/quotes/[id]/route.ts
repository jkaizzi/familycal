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
  if ("text" in body && String(body.text).trim()) data.text = String(body.text).trim();
  if ("enabled" in body) data.enabled = !!body.enabled;
  const quote = await prisma.contentItem.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(quote);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.contentItem.delete({ where: { id } });
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
