import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";
import { activeOverride, effectiveShouldBeOn } from "@/lib/schedule";
import { checkDisplayToken, unauthorized } from "@/lib/displayAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await checkDisplayToken(req))) return unauthorized();
  const settings = await getSettings();
  return NextResponse.json({
    timezone: settings.timezone,
    windows: settings.scheduleWindows,
    override: activeOverride(settings.displayOverride),
    shouldBeOnNow: effectiveShouldBeOn(settings),
  });
}
