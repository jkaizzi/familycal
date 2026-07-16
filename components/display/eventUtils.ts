import { DateTime } from "luxon";
import type { CalEvent } from "@/lib/calendar";
import type { MemberLite } from "./types";

export function todayEvents(events: CalEvent[], tz: string, now: DateTime) {
  const dayStart = now.setZone(tz).startOf("day");
  const dayEnd = dayStart.plus({ days: 1 });
  const inToday = events.filter((e) => {
    const start = DateTime.fromISO(e.start).setZone(tz);
    const end = DateTime.fromISO(e.end).setZone(tz);
    if (e.allDay) return start < dayEnd && end > dayStart;
    return start >= dayStart && start < dayEnd;
  });
  return {
    allDay: inToday.filter((e) => e.allDay),
    timed: inToday.filter((e) => !e.allDay),
  };
}

/** The next timed event today, or tomorrow's first if today is done. */
export function nextUp(
  events: CalEvent[],
  tz: string,
  now: DateTime
): { event: CalEvent; isTomorrow: boolean } | null {
  const dayEnd = now.setZone(tz).endOf("day");
  const timed = events
    .filter((e) => !e.allDay)
    .map((e) => ({ e, start: DateTime.fromISO(e.start).setZone(tz) }))
    .filter(({ start }) => start > now)
    .sort((a, b) => a.start.toMillis() - b.start.toMillis());
  if (timed.length === 0) return null;
  const first = timed[0];
  return { event: first.e, isTomorrow: first.start > dayEnd };
}

export type ImportantItem = {
  key: string;
  title: string;
  sticker: string;
  daysToGo: number;
  when: string; // "Today" | "Tomorrow" | "Tue" ...
};

export function importantWeek(
  events: CalEvent[],
  members: MemberLite[],
  tz: string,
  now: DateTime
): ImportantItem[] {
  const today = now.setZone(tz).startOf("day");
  const items: ImportantItem[] = [];

  for (const e of events) {
    if (!e.isImportant) continue;
    const start = DateTime.fromISO(e.start).setZone(tz).startOf("day");
    const days = Math.round(start.diff(today, "days").days);
    if (days < 0 || days > 7) continue;
    items.push({
      key: e.id,
      title: e.title,
      sticker: e.stickerKey,
      daysToGo: days,
      when: days === 0 ? "Today" : days === 1 ? "Tomorrow" : start.toFormat("EEE"),
    });
  }

  for (const m of members) {
    if (!m.birthday) continue;
    const [mm, dd] = m.birthday.split("-").map(Number);
    if (!mm || !dd) continue;
    let bday = DateTime.fromObject({ year: today.year, month: mm, day: dd }, { zone: tz });
    if (bday < today) bday = bday.plus({ years: 1 });
    const days = Math.round(bday.diff(today, "days").days);
    if (days > 7) continue;
    items.push({
      key: `bday-${m.id}`,
      title: `${m.name}'s Birthday!`,
      sticker: "birthday",
      daysToGo: days,
      when: days === 0 ? "Today" : days === 1 ? "Tomorrow" : bday.toFormat("EEE"),
    });
  }

  return items.sort((a, b) => a.daysToGo - b.daysToGo).slice(0, 5);
}

export function fmtTime(iso: string, tz: string, clockFormat: "12h" | "24h"): string {
  const dt = DateTime.fromISO(iso).setZone(tz);
  return clockFormat === "24h" ? dt.toFormat("HH:mm") : dt.toFormat("h:mm a");
}

export function tomorrowEvents(events: CalEvent[], tz: string, now: DateTime) {
  const dayStart = now.setZone(tz).startOf("day").plus({ days: 1 });
  const dayEnd = dayStart.plus({ days: 1 });
  const inDay = events.filter((e) => {
    const start = DateTime.fromISO(e.start).setZone(tz);
    const end = DateTime.fromISO(e.end).setZone(tz);
    if (e.allDay) return start < dayEnd && end > dayStart;
    return start >= dayStart && start < dayEnd;
  });
  return {
    allDay: inDay.filter((e) => e.allDay),
    timed: inDay.filter((e) => !e.allDay),
  };
}

/** "new" (created <24h ago) or "moved" (edited <24h ago, well after creation). */
export function eventBadge(
  e: CalEvent,
  now: DateTime
): "new" | "moved" | null {
  const DAY = 24 * 60 * 60 * 1000;
  const created = e.createdAt ? DateTime.fromISO(e.createdAt) : null;
  const updated = e.updatedAt ? DateTime.fromISO(e.updatedAt) : null;
  if (created && now.toMillis() - created.toMillis() < DAY) return "new";
  if (
    updated &&
    created &&
    now.toMillis() - updated.toMillis() < DAY &&
    updated.toMillis() - created.toMillis() > 5 * 60 * 1000
  ) {
    return "moved";
  }
  return null;
}

export type CountdownTile = {
  key: string;
  title: string;
  sticker: string;
  color: string | null;
  daysToGo: number;
};

/** Merge admin countdowns + member birthdays into display tiles. */
export function countdownTiles(
  countdowns: { id: string; title: string; date: string; sticker: string; memberId: string | null }[],
  members: MemberLite[],
  tz: string,
  now: DateTime,
  max = 2
): CountdownTile[] {
  const today = now.setZone(tz).startOf("day");
  const tiles: CountdownTile[] = [];

  for (const c of countdowns) {
    const date = DateTime.fromISO(c.date, { zone: tz }).startOf("day");
    const days = Math.round(date.diff(today, "days").days);
    if (days < 0) continue;
    const member = members.find((m) => m.id === c.memberId);
    tiles.push({
      key: c.id,
      title: c.title,
      sticker: c.sticker,
      color: member?.color ?? null,
      daysToGo: days,
    });
  }

  for (const m of members) {
    if (!m.birthday) continue;
    const [mm, dd] = m.birthday.split("-").map(Number);
    if (!mm || !dd) continue;
    let bday = DateTime.fromObject({ year: today.year, month: mm, day: dd }, { zone: tz });
    if (bday < today) bday = bday.plus({ years: 1 });
    const days = Math.round(bday.diff(today, "days").days);
    if (days > 30) continue;
    tiles.push({
      key: `bday-${m.id}`,
      title: `${m.name}'s birthday`,
      sticker: "birthday",
      color: m.color,
      daysToGo: days,
    });
  }

  return tiles.sort((a, b) => a.daysToGo - b.daysToGo).slice(0, max);
}

export function sleepsLabel(days: number): string {
  if (days === 0) return "Today!!";
  if (days === 1) return "1 sleep to go!";
  if (days <= 14) return `${days} sleeps to go!`;
  return `${days} days to go`;
}
