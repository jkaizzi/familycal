import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { guard } from "@/lib/adminGuard";
import { getConnectedAccounts, listVisibleCalendars, clearCalendarCache } from "@/lib/calendar";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const [configs, accounts, visible] = await Promise.all([
    prisma.calendarConfig.findMany({ include: { member: { select: { id: true, name: true } } } }),
    getConnectedAccounts(),
    listVisibleCalendars(),
  ]);
  return NextResponse.json({ configs, accounts, visible });
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  if (!body.googleId?.trim()) {
    return NextResponse.json({ error: "googleId required" }, { status: 400 });
  }
  const kind = body.kind === "ics" ? "ics" : "google";
  if (kind === "ics" && !/^https?:\/\//.test(body.googleId.trim())) {
    return NextResponse.json({ error: "ICS feed must be an http(s) URL" }, { status: 400 });
  }
  const config = await prisma.calendarConfig.upsert({
    where: { googleId: body.googleId.trim() },
    update: {
      name: body.name ?? body.googleId,
      enabled: true,
      accountEmail: body.accountEmail || undefined,
      isSchool: !!body.isSchool,
    },
    create: {
      googleId: body.googleId.trim(),
      name: body.name ?? body.googleId,
      kind,
      isSchool: !!body.isSchool,
      memberId: body.memberId || null,
      isImportant: !!body.isImportant,
      accountEmail: body.accountEmail || null,
    },
  });
  clearCalendarCache();
  notifyDisplay();
  return NextResponse.json(config);
}
