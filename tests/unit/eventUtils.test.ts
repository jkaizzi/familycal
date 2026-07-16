import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import type { CalEvent } from "@/lib/calendar";
import {
  todayEvents,
  tomorrowEvents,
  nextUp,
  eventBadge,
  countdownTiles,
  sleepsLabel,
  fmtTime,
} from "@/components/display/eventUtils";
import type { MemberLite } from "@/components/display/types";

const tz = "America/New_York";
const now = DateTime.fromISO("2026-07-15T12:00", { zone: tz });

function ev(overrides: Partial<CalEvent>): CalEvent {
  return {
    id: Math.random().toString(36).slice(2),
    calendarId: "test",
    title: "Event",
    start: "2026-07-15T14:00:00.000-04:00",
    end: "2026-07-15T15:00:00.000-04:00",
    allDay: false,
    location: null,
    note: null,
    memberIds: [],
    isImportant: false,
    stickerKey: "star",
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe("today/tomorrow filtering", () => {
  const events = [
    ev({ id: "today-pm", start: "2026-07-15T14:00:00.000-04:00", end: "2026-07-15T15:00:00.000-04:00" }),
    ev({ id: "today-am", start: "2026-07-15T08:00:00.000-04:00", end: "2026-07-15T09:00:00.000-04:00" }),
    ev({
      id: "allday-today",
      allDay: true,
      start: "2026-07-15T00:00:00.000-04:00",
      end: "2026-07-16T00:00:00.000-04:00",
    }),
    ev({ id: "tomorrow", start: "2026-07-16T09:00:00.000-04:00", end: "2026-07-16T10:00:00.000-04:00" }),
    ev({ id: "next-week", start: "2026-07-20T09:00:00.000-04:00", end: "2026-07-20T10:00:00.000-04:00" }),
  ];

  it("splits today's timed and all-day events", () => {
    const { allDay, timed } = todayEvents(events, tz, now);
    expect(timed.map((e) => e.id)).toEqual(["today-pm", "today-am"]);
    expect(allDay.map((e) => e.id)).toEqual(["allday-today"]);
  });

  it("multi-day all-day events cover today but a past-only one does not", () => {
    const spanning = ev({
      id: "span",
      allDay: true,
      start: "2026-07-14T00:00:00.000-04:00",
      end: "2026-07-17T00:00:00.000-04:00",
    });
    const ended = ev({
      id: "ended",
      allDay: true,
      start: "2026-07-13T00:00:00.000-04:00",
      end: "2026-07-15T00:00:00.000-04:00", // exclusive end = ended yesterday
    });
    const { allDay } = todayEvents([spanning, ended], tz, now);
    expect(allDay.map((e) => e.id)).toEqual(["span"]);
  });

  it("tomorrowEvents picks only tomorrow", () => {
    const { timed } = tomorrowEvents(events, tz, now);
    expect(timed.map((e) => e.id)).toEqual(["tomorrow"]);
  });
});

describe("nextUp", () => {
  it("picks the next future timed event today", () => {
    const events = [
      ev({ id: "past", start: "2026-07-15T08:00:00.000-04:00" }),
      ev({ id: "next", start: "2026-07-15T14:00:00.000-04:00" }),
      ev({ id: "later", start: "2026-07-15T18:00:00.000-04:00" }),
    ];
    const result = nextUp(events, tz, now);
    expect(result?.event.id).toBe("next");
    expect(result?.isTomorrow).toBe(false);
  });

  it("rolls to tomorrow's first event when today is done", () => {
    const events = [
      ev({ id: "past", start: "2026-07-15T08:00:00.000-04:00" }),
      ev({ id: "tmrw", start: "2026-07-16T07:30:00.000-04:00" }),
    ];
    const result = nextUp(events, tz, now);
    expect(result?.event.id).toBe("tmrw");
    expect(result?.isTomorrow).toBe(true);
  });

  it("returns null with nothing ahead", () => {
    expect(nextUp([ev({ start: "2026-07-15T08:00:00.000-04:00" })], tz, now)).toBeNull();
  });
});

describe("eventBadge", () => {
  it("flags recently created events as new", () => {
    const e = ev({ createdAt: now.minus({ hours: 3 }).toISO(), updatedAt: now.minus({ hours: 3 }).toISO() });
    expect(eventBadge(e, now)).toBe("new");
  });

  it("flags old events edited recently as moved", () => {
    const e = ev({
      createdAt: now.minus({ days: 30 }).toISO(),
      updatedAt: now.minus({ hours: 2 }).toISO(),
    });
    expect(eventBadge(e, now)).toBe("moved");
  });

  it("ignores stale events and same-moment micro-edits", () => {
    const stale = ev({
      createdAt: now.minus({ days: 30 }).toISO(),
      updatedAt: now.minus({ days: 10 }).toISO(),
    });
    expect(eventBadge(stale, now)).toBeNull();
    const micro = ev({
      createdAt: now.minus({ days: 30 }).toISO(),
      updatedAt: now.minus({ days: 30 }).plus({ minutes: 2 }).toISO(),
    });
    expect(eventBadge(micro, now)).toBeNull();
    expect(eventBadge(ev({}), now)).toBeNull(); // no timestamps (mock/hub events)
  });
});

describe("countdowns", () => {
  const members: MemberLite[] = [
    { id: "m1", name: "Riley", roleLabel: "Riley", type: "PERSON", color: "#B9A6E8", birthday: "07-20", avatar: null },
    { id: "m2", name: "Alex", roleLabel: "Dad", type: "PERSON", color: "#7EA8D9", birthday: "03-14", avatar: null },
  ];

  it("merges admin countdowns with near birthdays, sorted, capped", () => {
    const tiles = countdownTiles(
      [{ id: "c1", title: "Beach Trip", date: "2026-07-19", sticker: "travel", memberId: null }],
      members,
      tz,
      now
    );
    // Riley's birthday (07-20, 5 days) is within 30 days; Alex's (03-14) is not.
    expect(tiles.map((t) => t.title)).toEqual(["Beach Trip", "Riley's birthday"]);
    expect(tiles[0].daysToGo).toBe(4);
    expect(tiles[1].daysToGo).toBe(5);
  });

  it("drops past dates and respects max", () => {
    const tiles = countdownTiles(
      [
        { id: "past", title: "Yesterday", date: "2026-07-14", sticker: "star", memberId: null },
        { id: "a", title: "A", date: "2026-07-16", sticker: "star", memberId: null },
        { id: "b", title: "B", date: "2026-07-17", sticker: "star", memberId: null },
        { id: "c", title: "C", date: "2026-07-18", sticker: "star", memberId: null },
      ],
      [],
      tz,
      now
    );
    expect(tiles.map((t) => t.title)).toEqual(["A", "B"]);
  });

  it("labels sleeps under two weeks, days beyond", () => {
    expect(sleepsLabel(0)).toBe("Today!!");
    expect(sleepsLabel(1)).toBe("1 sleep to go!");
    expect(sleepsLabel(14)).toBe("14 sleeps to go!");
    expect(sleepsLabel(15)).toBe("15 days to go");
  });
});

describe("fmtTime", () => {
  it("formats 12h and 24h", () => {
    expect(fmtTime("2026-07-15T14:05:00.000-04:00", tz, "12h")).toBe("2:05 PM");
    expect(fmtTime("2026-07-15T14:05:00.000-04:00", tz, "24h")).toBe("14:05");
  });
});
