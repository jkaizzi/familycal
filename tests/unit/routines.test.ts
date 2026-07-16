import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import { activeRoutines, currentStepIndex, parseRoutineRow } from "@/lib/routines";
import type { RoutineLite, RoutineStep } from "@/lib/routines";

const tz = "America/New_York";
const at = (hhmm: string) =>
  DateTime.fromISO(`2026-07-15T${hhmm}`, { zone: tz }); // a Wednesday (day 3)

const morning: RoutineLite = {
  id: "r1",
  name: "Morning Routine",
  memberId: "riley",
  days: [1, 2, 3, 4, 5],
  start: "07:00",
  end: "08:00",
  steps: [
    { label: "Get dressed", sticker: "home" },
    { label: "Breakfast", sticker: "dinner" },
    { label: "Brush teeth", sticker: "tooth" },
    { label: "Pack bag", sticker: "school" },
  ],
};

describe("activeRoutines", () => {
  it("is active only inside its window on a matching day", () => {
    expect(activeRoutines([morning], tz, at("06:59"))).toHaveLength(0);
    expect(activeRoutines([morning], tz, at("07:00"))).toHaveLength(1);
    expect(activeRoutines([morning], tz, at("07:59"))).toHaveLength(1);
    expect(activeRoutines([morning], tz, at("08:00"))).toHaveLength(0);
  });

  it("respects days of week", () => {
    const sunday = DateTime.fromISO("2026-07-19T07:30", { zone: tz });
    expect(activeRoutines([morning], tz, sunday)).toHaveLength(0);
  });

  it("computes elapsed and the current step", () => {
    const [active] = activeRoutines([morning], tz, at("07:20"));
    expect(active.elapsedMin).toBeCloseTo(20, 1);
    expect(active.totalMin).toBe(60);
    // 4 flex steps over 60 min → 15 each; minute 20 is step 1 (Breakfast)
    expect(active.currentStep).toBe(1);
  });

  it("caps concurrent routines at max", () => {
    const second = { ...morning, id: "r2", name: "Also morning" };
    const third = { ...morning, id: "r3", name: "Third" };
    expect(activeRoutines([morning, second, third], tz, at("07:30"))).toHaveLength(2);
  });
});

describe("currentStepIndex", () => {
  const flex: RoutineStep[] = [
    { label: "a", sticker: "star" },
    { label: "b", sticker: "star" },
    { label: "c", sticker: "star" },
  ];

  it("splits the window evenly for flexible steps", () => {
    expect(currentStepIndex(flex, 0, 60)).toBe(0);
    expect(currentStepIndex(flex, 19.9, 60)).toBe(0);
    expect(currentStepIndex(flex, 20, 60)).toBe(1);
    expect(currentStepIndex(flex, 59, 60)).toBe(2);
  });

  it("honors explicit minutes with flex remainder", () => {
    const mixed: RoutineStep[] = [
      { label: "quick", sticker: "star", minutes: 5 },
      { label: "flex", sticker: "star" }, // gets 55 - 0 = remaining 45? total 60-15=45
      { label: "long", sticker: "star", minutes: 10 },
    ];
    // explicit = 15, flex share = 45
    expect(currentStepIndex(mixed, 4, 60)).toBe(0);
    expect(currentStepIndex(mixed, 5, 60)).toBe(1);
    expect(currentStepIndex(mixed, 49, 60)).toBe(1);
    expect(currentStepIndex(mixed, 50, 60)).toBe(2);
  });

  it("clamps past the end and handles empty", () => {
    expect(currentStepIndex(flex, 120, 60)).toBe(2);
    expect(currentStepIndex([], 10, 60)).toBe(-1);
  });
});

describe("parseRoutineRow", () => {
  it("parses JSON columns and rejects garbage", () => {
    const good = parseRoutineRow({
      id: "x",
      name: "n",
      memberId: null,
      days: "[1,2]",
      start: "07:00",
      end: "08:00",
      steps: '[{"label":"a","sticker":"star"}]',
    });
    expect(good?.days).toEqual([1, 2]);
    expect(good?.steps[0].label).toBe("a");
    expect(
      parseRoutineRow({
        id: "x",
        name: "n",
        memberId: null,
        days: "not json",
        start: "07:00",
        end: "08:00",
        steps: "[]",
      })
    ).toBeNull();
  });
});
