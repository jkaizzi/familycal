import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db";
import { checkDisplayToken, unauthorized } from "@/lib/displayAuth";
import { requireSession } from "@/auth";
import { photosDir } from "@/lib/photos";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Accessible with either the display token (TV) or an admin session (settings UI).
  const okToken = await checkDisplayToken(req);
  const okSession = okToken ? null : await requireSession();
  if (!okToken && !okSession) return unauthorized();

  const { id } = await params;
  const photo = await prisma.photo.findUnique({ where: { id } });
  if (!photo) return NextResponse.json({ error: "not found" }, { status: 404 });

  const file = path.join(photosDir(), photo.filename);
  if (!fs.existsSync(file)) {
    return NextResponse.json({ error: "file missing" }, { status: 404 });
  }
  const buf = fs.readFileSync(file);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=86400, immutable",
    },
  });
}
