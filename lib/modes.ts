import type { DateTime } from "luxon";
import type { DayMode, DisplayMode } from "./settings";

/** Which layout mode is active for a given local time. */
export function activeMode(dayModes: DayMode[], local: DateTime): DisplayMode {
  if (!dayModes?.length) return "day";
  const hhmm = local.toFormat("HH:mm");
  const sorted = [...dayModes].sort((a, b) => a.start.localeCompare(b.start));
  let current = sorted[sorted.length - 1].mode; // before first start = wrap from yesterday
  for (const m of sorted) {
    if (m.start <= hhmm) current = m.mode;
  }
  return current;
}
