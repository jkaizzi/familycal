import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

// Family quotes live as ContentItem rows (kind QUOTE) — the seeded pack plus
// anything added here. They alternate with internet quotes on the TV.

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const quotes = await prisma.contentItem.findMany({
    where: { kind: "QUOTE" },
    orderBy: [{ custom: "desc" }, { id: "asc" }],
  });
  return NextResponse.json(quotes);
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }
  const quote = await prisma.contentItem.create({
    data: { kind: "QUOTE", text: body.text.trim(), custom: true },
  });
  notifyDisplay();
  return NextResponse.json(quote);
}
