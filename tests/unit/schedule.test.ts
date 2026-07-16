import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import {
  shouldBeOnNow,
  activeOverride,
  effectiveShouldBeOn,
  nextWindowStart,
} from "@/lib/schedule";

const tz = "America/New_York";
const at = (iso: string) => DateTime.fromISO(iso, { zone: tz }) as DateTime<true>;

const windows = [
  { days: [0, 1, 2, 3, 4, 5, 6], on: "06:30", off: "08:30" },
  { days: [0, 1, 2, 3, 4, 5, 6], on: "15:00", off: "20:00" },
];

describe("shouldBeOnNow", () => {
  it.each<[string, boolean]>([
    ["2026-07-11T06:29", false],
    ["2026-07-11T06:30", true],
    ["2026-07-11T08:29", true],
    ["2026-07-11T08:30", false],
    ["2026-07-11T14:59", false],
    ["2026-07-11T19:59", true],
    ["2026-07-11T20:00", false],
    ["2026-07-11T23:59", false],
    ["2026-07-12T00:00", false],
  ])("%s → %s", (iso, want) => {
    expect(shouldBeOnNow(windows, tz, at(iso))).toBe(want);
  });

  it("handles DST transition days", () => {
    // Spring forward (Mar 8 2026) and fall back (Nov 1 2026)
    expect(shouldBeOnNow(windows, tz, at("2026-03-08T07:00"))).toBe(true);
    expect(shouldBeOnNow(windows, tz, at("2026-03-08T16:00"))).toBe(true);
    expect(shouldBeOnNow(windows, tz, at("2026-11-01T07:00"))).toBe(true);
    expect(shouldBeOnNow(windows, tz, at("2026-11-01T12:00"))).toBe(false);
  });

  it("supports windows that wrap past midnight", () => {
    const wrap = [{ days: [6], on: "21:00", off: "01:00" }]; // Saturday night
    expect(shouldBeOnNow(wrap, tz, at("2026-07-11T22:00"))).toBe(true);
    expect(shouldBeOnNow(wrap, tz, at("2026-07-12T00:30"))).toBe(true); // Sun after midnight
    expect(shouldBeOnNow(wrap, tz, at("2026-07-12T01:30"))).toBe(false);
    expect(shouldBeOnNow(wrap, tz, at("2026-07-12T22:00"))).toBe(false); // Sun night
  });
});

describe("manual power override", () => {
  const settings = { scheduleWindows: windows, timezone: tz, displayOverride: null };
  const inWindow = at("2026-07-11T16:00"); // schedule says ON
  const outWindow = at("2026-07-11T22:00"); // schedule says OFF

  it("without an override, follows the schedule", () => {
    expect(effectiveShouldBeOn(settings, inWindow)).toBe(true);
    expect(effectiveShouldBeOn(settings, outWindow)).toBe(false);
  });

  it("an off override wins inside a window; an on override wins outside", () => {
    const off = { ...settings, displayOverride: { state: "off" as const, until: null } };
    expect(effectiveShouldBeOn(off, inWindow)).toBe(false);
    const on = { ...settings, displayOverride: { state: "on" as const, until: null } };
    expect(effectiveShouldBeOn(on, outWindow)).toBe(true);
  });

  it("expired overrides are ignored and cleared by activeOverride", () => {
    const expired = { state: "off" as const, until: at("2026-07-11T15:00").toISO() };
    expect(activeOverride(expired, inWindow)).toBeNull();
    expect(
      effectiveShouldBeOn({ ...settings, displayOverride: expired }, inWindow)
    ).toBe(true);
    const live = { state: "off" as const, until: at("2026-07-11T23:00").toISO() };
    expect(activeOverride(live, inWindow)).toEqual(live);
  });

  it("nextWindowStart finds the next opening across days", () => {
    // 22:00 Saturday → next opening is Sunday 06:30
    const next = nextWindowStart(windows, tz, outWindow);
    expect(next.toISO()!.startsWith("2026-07-12T06:30")).toBe(true);
    // mid-morning → same-day 15:00 window
    const midday = nextWindowStart(windows, tz, at("2026-07-11T09:00"));
    expect(midday.toISO()!.startsWith("2026-07-11T15:00")).toBe(true);
    // no windows at all → tomorrow 06:30 fallback
    const none = nextWindowStart([], tz, outWindow);
    expect(none.toISO()!.startsWith("2026-07-12T06:30")).toBe(true);
  });
});
