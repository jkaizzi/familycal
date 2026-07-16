import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

const EDITABLE = [
  "name",
  "roleLabel",
  "type",
  "color",
  "birthday",
  "avatar",
  "status",
  "statusKey",
  "sortOrder",
] as const;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  for (const key of EDITABLE) {
    if (key in body) data[key] = body[key];
  }
  const member = await prisma.member.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(member);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  await prisma.member.delete({ where: { id } });
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
