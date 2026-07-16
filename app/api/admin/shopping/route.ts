import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { requireSession } from "@/auth";
import { getSettings } from "@/lib/settings";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;

  // Checked items clear at local midnight, like a real fridge list.
  const { timezone } = await getSettings();
  const dayStart = DateTime.now().setZone(timezone).startOf("day").toJSDate();
  await prisma.shoppingItem.deleteMany({ where: { done: true, doneAt: { lt: dayStart } } });

  const items = await prisma.shoppingItem.findMany({
    orderBy: [{ done: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json(items);
}

/** Add one item ({name}) or many ({names: []}, e.g. recipe ingredients). */
export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const session = await requireSession();
  const addedBy = session?.user?.name?.split(" ")[0] ?? null;
  const body = await req.json();

  const names: string[] = (Array.isArray(body.names) ? body.names : [body.name])
    .map((n: unknown) => String(n ?? "").trim())
    .filter(Boolean)
    .slice(0, 60);
  if (names.length === 0) {
    return NextResponse.json({ error: "name(s) required" }, { status: 400 });
  }

  // Skip exact duplicates that are still open.
  const open = await prisma.shoppingItem.findMany({ where: { done: false } });
  const existing = new Set(open.map((i) => i.name.toLowerCase()));
  const fresh = names.filter((n) => !existing.has(n.toLowerCase()));
  if (fresh.length > 0) {
    await prisma.shoppingItem.createMany({
      data: fresh.map((name) => ({ name, addedBy })),
    });
  }

  notifyDisplay();
  return NextResponse.json({ added: fresh.length, skipped: names.length - fresh.length });
}

/** Bulk clear: ?done=1 removes checked items. */
export async function DELETE(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  if (req.nextUrl.searchParams.get("done") === "1") {
    await prisma.shoppingItem.deleteMany({ where: { done: true } });
  }
  notifyDisplay();
  return NextResponse.json({ ok: true });
}
