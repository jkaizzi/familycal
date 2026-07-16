import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { guard } from "@/lib/adminGuard";
import { getSettings, setSetting, type DisplayOverride } from "@/lib/settings";
import { activeOverride, effectiveShouldBeOn, nextWindowStart } from "@/lib/schedule";
import { notifyDisplay } from "@/lib/displayBus";

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const settings = await getSettings();
  return NextResponse.json({
    override: activeOverride(settings.displayOverride),
    shouldBeOnNow: effectiveShouldBeOn(settings),
    sleepScreen: settings.sleepScreen,
  });
}

/**
 * Actions: "off-morning" (until the next schedule window), "off-1h",
 * "off" (until turned back on), "on" (wake outside schedule),
 * "auto" (clear override, follow the schedule).
 */
export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const { action } = await req.json();
  const settings = await getSettings();
  const now = DateTime.now();

  let override: DisplayOverride;
  switch (action) {
    case "off-morning":
      override = {
        state: "off",
        until: nextWindowStart(settings.scheduleWindows, settings.timezone, now).toISO(),
      };
      break;
    case "off-1h":
      override = { state: "off", until: now.plus({ hours: 1 }).toISO() };
      break;
    case "off":
      override = { state: "off", until: null };
      break;
    case "on":
      override = { state: "on", until: null };
      break;
    case "auto":
      override = null;
      break;
    default:
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }

  await setSetting("displayOverride", override);
  const state = override ? override.state : "auto";
  notifyDisplay({ kind: "power", mode: state });
  return NextResponse.json({
    override,
    shouldBeOnNow: effectiveShouldBeOn({ ...settings, displayOverride: override }, now),
  });
}
