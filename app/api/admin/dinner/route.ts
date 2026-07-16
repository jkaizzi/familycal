import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const days = await prisma.dinnerDay.findMany({ orderBy: { dayOfWeek: "asc" } });
  return NextResponse.json(days);
}

export async function PUT(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json(); // [{dayOfWeek, main, side1, side2, side3, ingredientsOnHand}]
  if (!Array.isArray(body)) {
    return NextResponse.json({ error: "expected array" }, { status: 400 });
  }
  for (const day of body) {
    if (typeof day.dayOfWeek !== "number" || day.dayOfWeek < 0 || day.dayOfWeek > 6) continue;
    // Recipe fields (recipeUrl/imageFile) are managed by /api/admin/dinner/recipe
    // and deliberately left untouched here.
    const data = {
      main: day.main || null,
      side1: day.side1 || null,
      side2: day.side2 || null,
      side3: day.side3 || null,
      ingredientsOnHand: !!day.ingredientsOnHand,
    };
    await prisma.dinnerDay.upsert({
      where: { dayOfWeek: day.dayOfWeek },
      update: data,
      create: { dayOfWeek: day.dayOfWeek, ...data },
    });
  }
  const days = await prisma.dinnerDay.findMany({ orderBy: { dayOfWeek: "asc" } });
  notifyDisplay();
  return NextResponse.json(days);
}
