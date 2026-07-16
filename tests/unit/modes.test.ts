import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import { activeMode } from "@/lib/modes";
import type { DayMode } from "@/lib/settings";

const modes: DayMode[] = [
  { start: "06:00", mode: "morning" },
  { start: "09:30", mode: "day" },
  { start: "19:30", mode: "evening" },
  { start: "21:00", mode: "ambient" },
];

const at = (hhmm: string) => DateTime.fromISO(`2026-07-15T${hhmm}`, { zone: "America/New_York" });

describe("activeMode", () => {
  it.each<[string, string]>([
    ["05:59", "ambient"], // before first start: wraps from yesterday's last mode
    ["06:00", "morning"],
    ["09:29", "morning"],
    ["09:30", "day"],
    ["19:29", "day"],
    ["19:30", "evening"],
    ["21:00", "ambient"],
    ["23:59", "ambient"],
    ["00:30", "ambient"],
  ])("%s → %s", (hhmm, want) => {
    expect(activeMode(modes, at(hhmm))).toBe(want);
  });

  it("defaults to day with no config", () => {
    expect(activeMode([], at("12:00"))).toBe("day");
  });

  it("sorts unsorted configs", () => {
    const shuffled: DayMode[] = [modes[2], modes[0], modes[3], modes[1]];
    expect(activeMode(shuffled, at("10:00"))).toBe("day");
  });
});
