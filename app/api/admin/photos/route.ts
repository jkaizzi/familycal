import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";
import { photosDir } from "@/lib/photos";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const photos = await prisma.photo.findMany({ orderBy: { sortOrder: "asc" } });
  return NextResponse.json(photos);
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const form = await req.formData();
  const file = form.get("file");
  const tag = String(form.get("tag") ?? "FAMILY");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const filename = `${crypto.randomBytes(8).toString("hex")}.webp`;
  try {
    // Compress + downscale: polaroid frames never need more than ~1200px.
    const out = await sharp(buf)
      .rotate() // respect EXIF orientation
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    await fs.writeFile(path.join(photosDir(), filename), out);
  } catch {
    return NextResponse.json({ error: "not a valid image" }, { status: 400 });
  }

  const count = await prisma.photo.count();
  const photo = await prisma.photo.create({
    data: {
      filename,
      tag: ["FAMILY", "PET", "ANY"].includes(tag) ? tag : "FAMILY",
      sortOrder: count,
    },
  });
  notifyDisplay();
  return NextResponse.json(photo);
}
