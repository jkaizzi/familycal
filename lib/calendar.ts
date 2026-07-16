import { google } from "googleapis";
import { DateTime } from "luxon";
import { prisma } from "./db";
import { stickerForEvent, type StickerKey } from "./stickers";

export type CalEvent = {
  id: string;
  calendarId: string;
  title: string;
  start: string; // ISO
  end: string; // ISO
  allDay: boolean;
  location: string | null;
  note: string | null; // first line of description
  memberIds: string[];
  isImportant: boolean;
  stickerKey: StickerKey;
  createdAt: string | null; // from Google; drives "new"/"changed" badges
  updatedAt: string | null;
};

export type CalendarPayload = {
  events: CalEvent[]; // next 7 days, sorted by start
  stale: boolean;
  connected: boolean;
  /** Next ~90 days from school-flagged ICS feeds (badges + break countdowns). */
  schoolAhead: { title: string; date: string; allDay: boolean }[];
};

type Cache = { at: number; data: CalendarPayload };
const g = globalThis as unknown as { __calCache?: Cache };
const TTL_MS = 5 * 60 * 1000;

/** Drop the events cache (call when calendar config changes). */
export function clearCalendarCache(): void {
  delete g.__calCache;
}

/**
 * Calendar access uses the OAuth tokens of whoever signed in to admin and
 * granted read-only calendar access — no service account needed. Each
 * account's refresh token mints access tokens on demand (googleapis
 * auto-refreshes).
 */
type OAuth2Client = InstanceType<typeof google.auth.OAuth2>;

async function getAccountClients(): Promise<Map<string, OAuth2Client>> {
  const accounts = await prisma.googleAccount.findMany();
  const map = new Map<string, OAuth2Client>();
  for (const a of accounts) {
    const client = new google.auth.OAuth2(
      process.env.GOOGLE_OAUTH_CLIENT_ID,
      process.env.GOOGLE_OAUTH_CLIENT_SECRET
    );
    client.setCredentials({ refresh_token: a.refreshToken });
    map.set(a.email, client);
  }
  return map;
}

/** Emails of connected Google accounts (for the admin status panel). */
export async function getConnectedAccounts(): Promise<string[]> {
  const accounts = await prisma.googleAccount.findMany({ select: { email: true } });
  return accounts.map((a) => a.email);
}

export type VisibleCalendar = { id: string; name: string; accountEmail: string };

/** Union of calendars every connected account can see. */
export async function listVisibleCalendars(): Promise<VisibleCalendar[]> {
  const clients = await getAccountClients();
  const out: VisibleCalendar[] = [];
  const seen = new Set<string>();
  for (const [email, auth] of clients) {
    try {
      const api = google.calendar({ version: "v3", auth });
      const res = await api.calendarList.list({ maxResults: 100 });
      for (const c of res.data.items ?? []) {
        if (!c.id || seen.has(c.id)) continue;
        seen.add(c.id);
        out.push({
          id: c.id,
          name: c.summaryOverride ?? c.summary ?? c.id,
          accountEmail: email,
        });
      }
    } catch {
      // Revoked/expired account: skip; the admin panel shows what connected.
    }
  }
  return out;
}

/**
 * Google Calendar descriptions are often HTML. The TV note is the first line
 * of plain text, kept short. Exported for tests.
 */
export function noteFromDescription(desc?: string | null): string | null {
  if (!desc) return null;
  const text = desc
    .replace(/<br\s*\/?>/gi, "\n")
    // Both opening and closing block tags break lines (a <b>headline</b>
    // followed by a <ul> must not glue onto the first list item).
    .replace(/<\/?(p|li|ul|ol|div|h[1-6])(\s[^>]*)?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'");
  const line = text
    .split("\n")
    .map((s) => s.trim())
    .find(Boolean);
  if (!line) return null;
  return line.length > 90 ? `${line.slice(0, 87)}…` : line;
}

/** Fabricated events for design work without Google credentials (MOCK_CALENDAR=1). */
async function mockEvents(timezone: string): Promise<CalendarPayload> {
  const now = DateTime.now().setZone(timezone);
  const members = await prisma.member.findMany({ orderBy: { sortOrder: "asc" } });
  const id = (i: number) => members[i % Math.max(1, members.length)]?.id;
  const mk = (
    title: string,
    start: DateTime,
    hours: number,
    opts: Partial<CalEvent> = {}
  ): CalEvent => ({
    id: `mock-${title}`,
    calendarId: "mock",
    title: title.replace(/^!\s*/, ""),
    start: start.toISO()!,
    end: start.plus({ hours }).toISO()!,
    allDay: false,
    location: null,
    note: null,
    memberIds: [],
    isImportant: title.trim().startsWith("!"),
    stickerKey: stickerForEvent(title),
    createdAt: null,
    updatedAt: null,
    ...opts,
  });
  const events: CalEvent[] = [
    mk("School drop-off", now.startOf("day").plus({ hours: 8 }), 1, { memberIds: [id(2), id(3)].filter(Boolean) as string[] }),
    mk("Swimming lesson", now.plus({ minutes: 25 }), 1, {
      note: "Don't forget goggles!",
      memberIds: [id(2)].filter(Boolean) as string[],
    }),
    mk("Soccer practice", now.plus({ hours: 3 }), 1.5, { memberIds: [id(3)].filter(Boolean) as string[] }),
    mk("Grocery run", now.plus({ hours: 5 }), 1, { memberIds: [id(0)].filter(Boolean) as string[] }),
    mk("Piano recital", now.plus({ days: 1 }).startOf("day").plus({ hours: 17 }), 2, {
      memberIds: [id(2)].filter(Boolean) as string[],
    }),
    mk("! Dentist — Riley", now.plus({ days: 2 }).startOf("day").plus({ hours: 9 }), 1, {
      memberIds: [id(3)].filter(Boolean) as string[],
    }),
    mk("! Rwanda Trip", now.plus({ days: 5 }).startOf("day").plus({ hours: 6 }), 12),
    {
      ...mk("Spirit Week at school", now.startOf("day"), 24),
      allDay: true,
    },
  ];
  events.sort((a, b) => a.start.localeCompare(b.start));
  const today = now.startOf("day");
  const schoolAhead = [
    { title: "No School: Teacher Workday", date: today.plus({ days: 3 }).toISODate()!, allDay: true },
    { title: "Winter Break", date: today.plus({ days: 30 }).toISODate()!, allDay: true },
  ];
  return { events, stale: false, connected: true, schoolAhead };
}

/** Fetch events for the next 7 local days across all enabled configured calendars. */
export async function getEvents(timezone: string): Promise<CalendarPayload> {
  if (process.env.MOCK_CALENDAR === "1") return mockEvents(timezone);
  const cached = g.__calCache;
  if (cached && Date.now() - cached.at < TTL_MS) {
    return { ...cached.data, stale: false };
  }

  const clients = await getAccountClients();
  const allConfigs = await prisma.calendarConfig.findMany({ where: { enabled: true } });
  const configs = allConfigs.filter((c) => c.kind !== "ics");
  const icsConfigs = allConfigs.filter((c) => c.kind === "ics");
  const googleUsable = clients.size > 0 && configs.length > 0;
  if (!googleUsable && icsConfigs.length === 0) {
    const empty: CalendarPayload = {
      events: [],
      stale: false,
      connected: clients.size > 0,
      schoolAhead: [],
    };
    return cached ? { ...cached.data, stale: true } : empty;
  }
  const fallback = clients.values().next().value;

  const now = DateTime.now().setZone(timezone);
  const dayStart = now.startOf("day");
  const rangeEnd = dayStart.plus({ days: 8 });

  // ICS feeds fetch independently; one broken feed never hides the others.
  const { fetchIcsCalendar } = await import("./ics");
  const icsResults = await Promise.all(
    icsConfigs.map(async (cfg) => {
      try {
        return {
          cfg,
          parsed: await fetchIcsCalendar(
            {
              googleId: cfg.googleId,
              name: cfg.name,
              memberId: cfg.memberId,
              isImportant: cfg.isImportant,
              isSchool: cfg.isSchool,
            },
            timezone,
            now
          ),
        };
      } catch {
        return null;
      }
    })
  );
  const icsEvents = icsResults.filter(Boolean).flatMap((r) => r!.parsed.events);
  const schoolAhead = icsResults
    .filter((r) => r && r.cfg.isSchool)
    .flatMap((r) => r!.parsed.ahead);

  try {
    const perCal = await Promise.all(
      (googleUsable ? configs : []).map(async (cfg) => {
        const auth =
          (cfg.accountEmail && clients.get(cfg.accountEmail)) || fallback!;
        const api = google.calendar({ version: "v3", auth });
        const res = await api.events.list({
          calendarId: cfg.googleId,
          timeMin: dayStart.toISO()!,
          timeMax: rangeEnd.toISO()!,
          singleEvents: true,
          orderBy: "startTime",
          maxResults: 100,
          timeZone: timezone,
        });
        return (res.data.items ?? []).map((ev): CalEvent | null => {
          const title = ev.summary ?? "(untitled)";
          const allDay = !!ev.start?.date;
          const start = allDay
            ? DateTime.fromISO(ev.start!.date!, { zone: timezone }).toISO()!
            : DateTime.fromISO(ev.start!.dateTime!).setZone(timezone).toISO()!;
          const end = allDay
            ? DateTime.fromISO(ev.end?.date ?? ev.start!.date!, { zone: timezone }).toISO()!
            : DateTime.fromISO(ev.end?.dateTime ?? ev.start!.dateTime!).setZone(timezone).toISO()!;
          if (!ev.id) return null;
          const note = noteFromDescription(ev.description);
          return {
            id: `${cfg.googleId}:${ev.id}`,
            calendarId: cfg.googleId,
            title: title.replace(/^!\s*/, ""),
            start,
            end,
            allDay,
            location: ev.location ?? null,
            note,
            memberIds: cfg.memberId ? [cfg.memberId] : [],
            isImportant: cfg.isImportant || title.trim().startsWith("!"),
            stickerKey: stickerForEvent(title),
            createdAt: ev.created ?? null,
            updatedAt: ev.updated ?? null,
          };
        });
      })
    );

    // Merge duplicate events (same Google event id shared across calendars).
    const byId = new Map<string, CalEvent>();
    for (const ev of perCal.flat()) {
      if (!ev) continue;
      const gid = ev.id.split(":").slice(1).join(":");
      const existing = byId.get(gid);
      if (existing) {
        existing.memberIds = [...new Set([...existing.memberIds, ...ev.memberIds])];
        existing.isImportant = existing.isImportant || ev.isImportant;
      } else {
        byId.set(gid, ev);
      }
    }
    const events = [...byId.values(), ...icsEvents].sort((a, b) =>
      a.start.localeCompare(b.start)
    );
    const data: CalendarPayload = { events, stale: false, connected: true, schoolAhead };
    g.__calCache = { at: Date.now(), data };
    return data;
  } catch {
    if (cached) return { ...cached.data, stale: true };
    return { events: icsEvents, stale: true, connected: true, schoolAhead };
  }
}
