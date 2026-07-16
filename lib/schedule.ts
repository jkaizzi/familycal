import { DateTime } from "luxon";
import type { ScheduleWindow, DisplayOverride, Settings } from "./settings";

/** The override, if it hasn't expired. */
export function activeOverride(
  override: DisplayOverride,
  now: DateTime = DateTime.now()
): DisplayOverride {
  if (!override) return null;
  if (override.until && DateTime.fromISO(override.until) <= now) return null;
  return override;
}

/** Schedule + manual override → should the screen be on right now? */
export function effectiveShouldBeOn(
  settings: Pick<Settings, "scheduleWindows" | "timezone" | "displayOverride">,
  now: DateTime = DateTime.now()
): boolean {
  const override = activeOverride(settings.displayOverride, now);
  if (override) return override.state === "on";
  return shouldBeOnNow(settings.scheduleWindows, settings.timezone, now);
}

/** The next moment a schedule window opens (for "off until morning"). */
export function nextWindowStart(
  windows: ScheduleWindow[],
  timezone: string,
  now: DateTime = DateTime.now()
): DateTime {
  const local = now.setZone(timezone);
  for (let d = 0; d < 8; d++) {
    const day = local.plus({ days: d }).startOf("day");
    const weekday = day.weekday % 7;
    const starts = windows
      .filter((w) => w.days.includes(weekday))
      .map((w) => {
        const [h, m] = w.on.split(":").map(Number);
        return day.set({ hour: h, minute: m });
      })
      .filter((t) => t > local)
      .sort((a, b) => a.toMillis() - b.toMillis());
    if (starts.length > 0) return starts[0];
  }
  // No windows configured: default to 6:30 tomorrow.
  return local.plus({ days: 1 }).startOf("day").set({ hour: 6, minute: 30 });
}

/**
 * Whether the display should currently be powered on. Windows are evaluated
 * in the family timezone; a window whose `off` is <= `on` wraps past midnight
 * (e.g. 21:00–01:00 counts as on late evening and after midnight on the
 * *following* calendar day, attributed to the window's start day).
 */
export function shouldBeOnNow(
  windows: ScheduleWindow[],
  timezone: string,
  now: DateTime = DateTime.now()
): boolean {
  const local = now.setZone(timezone);
  const minutes = local.hour * 60 + local.minute;
  const today = local.weekday % 7; // luxon: 1=Mon..7=Sun → 0=Sun..6=Sat
  const yesterday = (today + 6) % 7;

  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  };

  for (const w of windows) {
    const on = toMin(w.on);
    const off = toMin(w.off);
    if (off > on) {
      if (w.days.includes(today) && minutes >= on && minutes < off) return true;
    } else {
      // Wraps midnight: on-day evening, or next-day early morning.
      if (w.days.includes(today) && minutes >= on) return true;
      if (w.days.includes(yesterday) && minutes < off) return true;
    }
  }
  return false;
}
