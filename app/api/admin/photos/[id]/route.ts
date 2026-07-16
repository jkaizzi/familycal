import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";
import { photosDir } from "@/lib/photos";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if ("tag" in body && ["FAMILY", "PET", "ANY"].includes(body.tag)) data.tag = body.tag;
  if ("enabled" in body) data.enabled = !!body.enabled;
  if ("sortOrder" in body) data.sortOrder = Number(body.sortOrder) || 0;
  const photo = await prisma.photo.update({ where: { id }, data });
  notifyDisplay();
  return NextResponse.json(photo);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const photo = await prisma.photo.delete({ where: { id } });
  await fs.unlink(path.join(photosDir(), photo.filename)).catch(() => {});
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
