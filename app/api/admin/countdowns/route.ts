import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const countdowns = await prisma.countdown.findMany({ orderBy: { date: "asc" } });
  return NextResponse.json(countdowns);
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  if (!body.title?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(body.date ?? "")) {
    return NextResponse.json({ error: "title and date (YYYY-MM-DD) required" }, { status: 400 });
  }
  const countdown = await prisma.countdown.create({
    data: {
      title: body.title.trim(),
      date: body.date,
      sticker: body.sticker || "star",
      memberId: body.memberId || null,
    },
  });
  notifyDisplay();
  return NextResponse.json(countdown);
}
