import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/adminGuard";
import { notifyDisplay } from "@/lib/displayBus";
import { getSettings, setSetting, type Settings } from "@/lib/settings";
import { newDisplayToken } from "@/lib/displayAuth";

const EDITABLE: (keyof Settings)[] = [
  "familyName",
  "location",
  "timezone",
  "clockFormat",
  "tempUnit",
  "photoRotationMinutes",
  "eveningMode",
  "theme",
  "quoteRotationHours",
  "sleepScreen",
  "statusBanner",
  "scheduleWindows",
  "dayModes",
  "allowlist",
];

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  return NextResponse.json(await getSettings());
}

export async function PATCH(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const body = await req.json();
  for (const key of EDITABLE) {
    if (key in body) await setSetting(key, body[key]);
  }
  if (body.regenerateDisplayToken) {
    await setSetting("displayToken", newDisplayToken());
  }
  notifyDisplay();
  return NextResponse.json(await getSettings());
}
