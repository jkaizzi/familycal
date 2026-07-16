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
  if ("done" in body) {
    data.done = !!body.done;
    data.doneAt = body.done ? new Date() : null;
  }
  const item = await prisma.shoppingItem.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(item);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.shoppingItem.delete({ where: { id } });
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
