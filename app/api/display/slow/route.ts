import { NextRequest, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getWeather } from "@/lib/weather";
import { getEvents } from "@/lib/calendar";
import { pickDaily } from "@/lib/rotation";
import { schoolBadges, schoolBreakCountdowns } from "@/lib/school";
import { parseRoutineRow } from "@/lib/routines";
import { ensureCalendarWatcher } from "@/lib/calendarWatch";
import { getQuote } from "@/lib/quotes";
import { effectiveShouldBeOn } from "@/lib/schedule";
import { checkDisplayToken, unauthorized } from "@/lib/displayAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await checkDisplayToken(req))) return unauthorized();

  const settings = await getSettings();
  ensureCalendarWatcher(settings.timezone);
  const now = DateTime.now().setZone(settings.timezone);
  const dateKey = now.toISODate()!;

  const [weather, calendar, members, dinnerWeek, photos, content, countdowns, shoppingCount, routineRows] =
    await Promise.all([
      getWeather(settings.location.lat, settings.location.lon, settings.timezone, settings.tempUnit),
      getEvents(settings.timezone),
      prisma.member.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.dinnerDay.findMany({ orderBy: { dayOfWeek: "asc" } }),
      prisma.photo.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
      prisma.contentItem.findMany({ where: { enabled: true } }),
      prisma.countdown.findMany({
        where: { enabled: true, date: { gte: dateKey } },
        orderBy: { date: "asc" },
        take: 6,
      }),
      prisma.shoppingItem.count({ where: { done: false } }),
      prisma.routine.findMany({ where: { enabled: true } }),
    ]);
  const dinner = dinnerWeek.find((d) => d.dayOfWeek === now.weekday % 7) ?? null;

  const byKind = (kind: string) => content.filter((c) => c.kind === kind);
  const affirmations = byKind("AFFIRMATION");
  const affirmation = pickDaily(affirmations, dateKey, "affirmation");
  // Second sticky note must differ from the first when possible.
  const rest = affirmations.filter((a) => a.id !== affirmation?.id);
  const miniAffirmation = pickDaily(rest.length ? rest : affirmations, dateKey, "mini-affirmation");

  const token = req.nextUrl.searchParams.get("token")!;
  const photoUrl = (id: string) => `/api/photos/${id}?token=${token}`;

  return NextResponse.json({
    familyName: settings.familyName,
    timezone: settings.timezone,
    clockFormat: settings.clockFormat,
    tempUnit: settings.tempUnit,
    photoRotationMinutes: settings.photoRotationMinutes,
    eveningMode: settings.eveningMode,
    theme: settings.theme,
    locationLabel: settings.location.label,
    weather,
    calendar,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      roleLabel: m.roleLabel,
      type: m.type,
      color: m.color,
      birthday: m.birthday,
      avatar: m.avatar,
    })),
    dinner: dinner
      ? {
          ...dinner,
          imageUrl: dinner.imageFile
            ? `/api/dinner-image/${dinner.imageFile}?token=${token}`
            : null,
        }
      : null,
    dinnerWeek: dinnerWeek.map((d) => ({
      dayOfWeek: d.dayOfWeek,
      main: d.main,
      imageUrl: d.imageFile ? `/api/dinner-image/${d.imageFile}?token=${token}` : null,
    })),
    countdowns: [
      ...countdowns.map((c) => ({
        id: c.id,
        title: c.title,
        date: c.date,
        sticker: c.sticker,
        memberId: c.memberId,
      })),
      // School breaks become countdown tiles automatically.
      ...schoolBreakCountdowns(calendar.schoolAhead, settings.timezone, now),
    ],
    schoolBadges: schoolBadges(calendar.schoolAhead, settings.timezone, now),
    dayModes: settings.dayModes,
    shoppingCount,
    routines: routineRows.map(parseRoutineRow).filter(Boolean),
    screenOff: !effectiveShouldBeOn(settings),
    sleepScreen: settings.sleepScreen,
    photos: {
      family: photos.filter((p) => p.tag === "FAMILY" || p.tag === "ANY").map((p) => photoUrl(p.id)),
      pet: photos.filter((p) => p.tag === "PET").map((p) => photoUrl(p.id)),
    },
    daily: {
      joke: pickDaily(byKind("JOKE"), dateKey, "joke"),
      fact: pickDaily(byKind("FACT"), dateKey, "fact"),
      kindness: pickDaily(byKind("KINDNESS"), dateKey, "kindness"),
      affirmation,
      miniAffirmation,
    },
    quote: await (async () => {
      const q = await getQuote(settings.quoteRotationHours, byKind("QUOTE"));
      return {
        text: q.text,
        author: q.author,
        source: q.source,
        imageUrl: q.imageFile ? `/api/dinner-image/${q.imageFile}?token=${token}` : null,
      };
    })(),
  });
}
