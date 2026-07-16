import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const routines = await prisma.routine.findMany({ orderBy: { start: "asc" } });
  return NextResponse.json(routines);
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const routine = await prisma.routine.create({
    data: {
      name: body.name.trim(),
      memberId: body.memberId || null,
      days: JSON.stringify(body.days ?? [1, 2, 3, 4, 5]),
      start: body.start ?? "07:00",
      end: body.end ?? "08:00",
      steps: JSON.stringify(body.steps ?? []),
    },
  });
  notifyDisplay();
  return NextResponse.json(routine);
}
