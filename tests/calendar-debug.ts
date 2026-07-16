// Diagnostic: show connected accounts, configured calendars, and try a raw
// events.list call with errors printed instead of swallowed.
// Run: npx tsx tests/calendar-debug.ts
import { PrismaClient } from "@prisma/client";
import { google } from "googleapis";
import { DateTime } from "luxon";

const prisma = new PrismaClient();

async function main() {
  const accounts = await prisma.googleAccount.findMany();
  console.log(
    "GoogleAccount rows:",
    accounts.map((a) => ({ email: a.email, tokenChars: a.refreshToken.length }))
  );
  const configs = await prisma.calendarConfig.findMany();
  console.log(
    "CalendarConfig rows:",
    configs.map((c) => ({
      googleId: c.googleId,
      name: c.name,
      enabled: c.enabled,
      accountEmail: c.accountEmail,
    }))
  );

  if (accounts.length === 0) {
    console.log("No refresh token stored — sign-in did not complete with calendar scope.");
    return;
  }

  for (const a of accounts) {
    const client = new google.auth.OAuth2(
      process.env.GOOGLE_OAUTH_CLIENT_ID,
      process.env.GOOGLE_OAUTH_CLIENT_SECRET
    );
    client.setCredentials({ refresh_token: a.refreshToken });
    const api = google.calendar({ version: "v3", auth: client });

    try {
      const list = await api.calendarList.list({ maxResults: 50 });
      console.log(
        `\n[${a.email}] calendarList:`,
        (list.data.items ?? []).map((c) => c.id)
      );
    } catch (e) {
      console.error(`\n[${a.email}] calendarList FAILED:`, (e as Error).message);
    }

    const tz = "America/New_York";
    const timeMin = DateTime.now().setZone(tz).startOf("day").toISO()!;
    const timeMax = DateTime.now().setZone(tz).startOf("day").plus({ days: 8 }).toISO()!;
    for (const cfg of configs.filter((c) => c.enabled)) {
      try {
        const res = await api.events.list({
          calendarId: cfg.googleId,
          timeMin,
          timeMax,
          singleEvents: true,
          orderBy: "startTime",
          maxResults: 10,
          timeZone: tz,
        });
        console.log(
          `[${a.email}] events for "${cfg.googleId}": ${res.data.items?.length ?? 0}`,
          (res.data.items ?? []).slice(0, 5).map((ev) => `${ev.start?.dateTime ?? ev.start?.date} ${ev.summary}`)
        );
      } catch (e) {
        console.error(`[${a.email}] events for "${cfg.googleId}" FAILED:`, (e as Error).message);
      }
    }
  }
}

main().finally(() => prisma.$disconnect());
