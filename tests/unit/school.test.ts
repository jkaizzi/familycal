import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import { parseIcsEvents } from "@/lib/ics";
import { schoolBadges, schoolBreakCountdowns } from "@/lib/school";

const tz = "America/New_York";
const now = DateTime.fromISO("2026-09-01T12:00", { zone: tz });

const cfg = {
  googleId: "https://example.org/feed.ics",
  name: "District",
  memberId: null,
  isImportant: false,
  isSchool: true,
};

// Shaped like a real Finalsite district feed (all-day VALUE=DATE + timed events).
const FIXTURE = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:1@example",
  "DTSTART;VALUE=DATE:20260907",
  "DTEND;VALUE=DATE:20260908",
  "SUMMARY:No School & District Offices Closed: Labor Day",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:2@example",
  "DTSTART;VALUE=DATE:20260902",
  "DTEND;VALUE=DATE:20260903",
  "SUMMARY:Early Release Wednesday",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:3@example",
  "DTSTART;TZID=America/New_York:20260903T170000",
  "DTEND;TZID=America/New_York:20260903T190000",
  "SUMMARY:School Committee Meeting",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:4@example",
  "DTSTART;VALUE=DATE:20261224",
  "DTEND;VALUE=DATE:20270103",
  "SUMMARY:Winter Break",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:5@example",
  "DTSTART;VALUE=DATE:20250101",
  "DTEND;VALUE=DATE:20250102",
  "SUMMARY:Ancient event outside every window",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("parseIcsEvents", () => {
  const parsed = parseIcsEvents(FIXTURE, cfg, tz, now);

  it("keeps only events in the 8-day display range", () => {
    const titles = parsed.events.map((e) => e.title);
    expect(titles).toContain("No School & District Offices Closed: Labor Day");
    expect(titles).toContain("Early Release Wednesday");
    expect(titles).toContain("School Committee Meeting");
    expect(titles).not.toContain("Winter Break"); // December
    expect(titles).not.toContain("Ancient event outside every window");
  });

  it("marks all-day vs timed correctly, in the family timezone", () => {
    const labor = parsed.events.find((e) => e.title.includes("Labor Day"))!;
    expect(labor.allDay).toBe(true);
    expect(labor.start.startsWith("2026-09-07T00:00")).toBe(true);
    const meeting = parsed.events.find((e) => e.title.includes("Committee"))!;
    expect(meeting.allDay).toBe(false);
    expect(meeting.start).toContain("2026-09-03T17:00");
  });

  it("collects a 90-day horizon for school logic", () => {
    const titles = parsed.ahead.map((a) => a.title);
    expect(titles).toContain("No School & District Offices Closed: Labor Day");
    expect(titles).not.toContain("Winter Break"); // Dec 24 > Sep 1 + 90 days
    expect(titles).not.toContain("Ancient event outside every window");
  });
});

describe("schoolBadges", () => {
  const ahead = [
    { title: "Early Release Wednesday", date: "2026-09-02", allDay: true },
    { title: "No School & District Offices Closed: Labor Day", date: "2026-09-07", allDay: true },
    { title: "No School: Rosh Hashanah", date: "2026-09-22", allDay: true }, // >7 days
    { title: "School Committee Meeting", date: "2026-09-03", allDay: false }, // no badge
  ];

  it("badges closures within 7 days, nearest first, capped", () => {
    const badges = schoolBadges(ahead, tz, now);
    expect(badges.map((b) => `${b.label} ${b.when}`)).toEqual([
      "EARLY RELEASE TOMORROW",
      "NO SCHOOL MON",
    ]);
  });

  it("dedupes same-kind same-day and respects max", () => {
    const dup = [
      { title: "No School (District)", date: "2026-09-07", allDay: true },
      { title: "No School & Offices Closed", date: "2026-09-07", allDay: true },
    ];
    expect(schoolBadges(dup, tz, now)).toHaveLength(1);
  });
});

describe("schoolBreakCountdowns", () => {
  it("turns break spans into a single countdown at the first day", () => {
    const ahead = [
      { title: "Winter Break", date: "2026-12-24", allDay: true },
      { title: "Winter Break", date: "2026-12-26", allDay: true },
      { title: "Last Day of School", date: "2027-06-17", allDay: true },
      { title: "School Committee Meeting", date: "2026-09-03", allDay: false },
    ];
    const tiles = schoolBreakCountdowns(ahead, tz, now);
    expect(tiles.map((t) => [t.title, t.date])).toEqual([
      ["Winter Break", "2026-12-24"],
      ["Last Day of School", "2027-06-17"],
    ]);
    expect(tiles.every((t) => t.sticker === "school")).toBe(true);
  });

  it("collapses First Day of School variants into one milestone tile", () => {
    const ahead = [
      { title: "First Day of School: Grades 1-12+", date: "2026-09-01", allDay: true },
      { title: "First Day of School: Kindergarten & CPP", date: "2026-09-03", allDay: true },
    ];
    const tiles = schoolBreakCountdowns(ahead, tz, now);
    expect(tiles).toHaveLength(1);
    expect(tiles[0].title).toBe("First Day of School");
    expect(tiles[0].date).toBe("2026-09-01");
  });
});
