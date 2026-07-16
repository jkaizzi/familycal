import ical from "node-ical";
import { DateTime } from "luxon";
import { stickerForEvent, type StickerKey } from "./stickers";
import type { CalEvent } from "./calendar";

export type ParsedIcs = {
  /** Events inside the display range (today → +8 days). */
  events: CalEvent[];
  /** All events in the next ~90 days (for break countdowns and badges). */
  ahead: { title: string; date: string; allDay: boolean }[];
};

type IcsConfig = {
  googleId: string; // the feed URL
  name: string;
  memberId: string | null;
  isImportant: boolean;
  isSchool: boolean;
};

/**
 * Parse ICS text into our internal event shape. Recurring events (RRULE) are
 * not expanded — school/district feeds publish concrete dates. Exported for
 * tests; fetching is separate so fixtures can be parsed offline.
 */
export function parseIcsEvents(
  text: string,
  cfg: IcsConfig,
  timezone: string,
  now: DateTime
): ParsedIcs {
  const parsed = ical.parseICS(text);
  const dayStart = now.setZone(timezone).startOf("day");
  const rangeEnd = dayStart.plus({ days: 8 });
  const aheadEnd = dayStart.plus({ days: 90 });

  const events: CalEvent[] = [];
  const ahead: ParsedIcs["ahead"] = [];

  // node-ical returns VALUE=DATE entries as midnight in the *server's* local
  // timezone; read the wall-clock date and rebuild it in the family timezone.
  const toAllDay = (d: Date) => {
    const local = DateTime.fromJSDate(d);
    return DateTime.fromObject(
      { year: local.year, month: local.month, day: local.day },
      { zone: timezone }
    );
  };

  for (const item of Object.values(parsed)) {
    if (!item || item.type !== "VEVENT" || !item.start) continue;
    const allDay = (item.datetype ?? "date-time") === "date";
    const start = allDay
      ? toAllDay(item.start)
      : DateTime.fromJSDate(item.start).setZone(timezone);
    const rawEnd = item.end ?? item.start;
    const end = allDay ? toAllDay(rawEnd) : DateTime.fromJSDate(rawEnd).setZone(timezone);
    const title = String(item.summary ?? "(untitled)").trim();
    if (!title) continue;

    if (start >= dayStart && start < aheadEnd) {
      ahead.push({ title, date: start.toISODate()!, allDay });
    }

    // Same visibility rule as Google events: timed events by start; all-day
    // events by overlap with the range.
    const visible = allDay
      ? start < rangeEnd && end > dayStart
      : start >= dayStart && start < rangeEnd;
    if (!visible) continue;

    events.push({
      id: `${cfg.googleId}:${item.uid ?? `${title}-${start.toISO()}`}`,
      calendarId: cfg.googleId,
      title: title.replace(/^!\s*/, ""),
      start: start.toISO()!,
      end: end.toISO()!,
      allDay,
      location: item.location ? String(item.location) : null,
      note: null,
      memberIds: cfg.memberId ? [cfg.memberId] : [],
      isImportant: cfg.isImportant || title.trim().startsWith("!"),
      stickerKey: cfg.isSchool ? schoolSticker(title) : stickerForEvent(title),
      createdAt: null,
      updatedAt: null,
    });
  }

  events.sort((a, b) => a.start.localeCompare(b.start));
  ahead.sort((a, b) => a.date.localeCompare(b.date));
  return { events, ahead };
}

function schoolSticker(title: string): StickerKey {
  const generic = stickerForEvent(title);
  return generic === "star" ? "school" : generic;
}

/** Fetch and parse one ICS feed. Throws on network/parse failure. */
export async function fetchIcsCalendar(
  cfg: IcsConfig,
  timezone: string,
  now: DateTime
): Promise<ParsedIcs> {
  const res = await fetch(cfg.googleId, {
    headers: { "User-Agent": "FamilyHub/1.0 (+self-hosted family dashboard)" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`ICS feed returned ${res.status}`);
  return parseIcsEvents(await res.text(), cfg, timezone, now);
}
