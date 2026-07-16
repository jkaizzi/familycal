import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { checkDisplayToken, unauthorized } from "@/lib/displayAuth";
import { requireSession } from "@/auth";
import { photosDir } from "@/lib/photos";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  const okToken = await checkDisplayToken(req);
  const okSession = okToken ? null : await requireSession();
  if (!okToken && !okSession) return unauthorized();

  const { file } = await params;
  const base = path.basename(file); // no traversal
  // Serves the app-generated images: dinner photos and quote backgrounds.
  const allowed = (base.startsWith("dinner-") || base.startsWith("quote-")) && base.endsWith(".webp");
  if (!allowed) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const full = path.join(photosDir(), base);
  if (!fs.existsSync(full)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(fs.readFileSync(full)), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=86400, immutable",
    },
  });
}
