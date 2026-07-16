import { DateTime } from "luxon";

export type SchoolBadge = {
  key: string;
  label: string; // "NO SCHOOL" | "EARLY RELEASE" | "HALF DAY"
  when: string; // "TODAY" | "TOMORROW" | "FRI"
  daysAway: number;
  title: string; // original event title
};

export type SchoolAheadEvent = { title: string; date: string; allDay: boolean };

const BADGE_RULES: [RegExp, string][] = [
  [/no school|school closed|schools closed|offices closed/i, "NO SCHOOL"],
  [/early release|early dismissal/i, "EARLY RELEASE"],
  [/half[- ]day/i, "HALF DAY"],
];

const BREAK_RULE =
  /(winter|spring|summer|february|april|fall|holiday|thanksgiving)\s+(break|vacation|recess)|(last|first) day of school/i;

/** Big header badges for school closures/oddities in the next 7 days. */
export function schoolBadges(
  ahead: SchoolAheadEvent[],
  timezone: string,
  now: DateTime,
  max = 2
): SchoolBadge[] {
  const today = now.setZone(timezone).startOf("day");
  const badges: SchoolBadge[] = [];
  const seen = new Set<string>();

  for (const ev of ahead) {
    const rule = BADGE_RULES.find(([re]) => re.test(ev.title));
    if (!rule) continue;
    const date = DateTime.fromISO(ev.date, { zone: timezone });
    const days = Math.round(date.diff(today, "days").days);
    if (days < 0 || days > 7) continue;
    const key = `${rule[1]}-${ev.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    badges.push({
      key,
      label: rule[1],
      when: days === 0 ? "TODAY" : days === 1 ? "TOMORROW" : date.toFormat("ccc").toUpperCase(),
      daysAway: days,
      title: ev.title,
    });
  }

  return badges.sort((a, b) => a.daysAway - b.daysAway).slice(0, max);
}

/** School breaks in the next ~90 days become countdown tiles automatically. */
export function schoolBreakCountdowns(
  ahead: SchoolAheadEvent[],
  timezone: string,
  now: DateTime
): { id: string; title: string; date: string; sticker: string; memberId: null }[] {
  const today = now.setZone(timezone).startOf("day");
  // Group by the base title (before any ":") so "First Day of School:
  // Grades 1-12" and ": Kindergarten" collapse into one tile at the
  // earliest date, and a multi-day break counts to its first day.
  const base = (title: string) => title.split(":")[0].replace(/\s*\(.*\)$/, "").trim();
  const norm = (title: string) => base(title).toLowerCase().replace(/[^a-z ]/g, "").trim();

  const byTitle = new Map<string, { title: string; date: string }>();
  for (const ev of ahead) {
    if (!BREAK_RULE.test(ev.title)) continue;
    const date = DateTime.fromISO(ev.date, { zone: timezone });
    if (date < today) continue;
    const key = norm(ev.title);
    const existing = byTitle.get(key);
    if (!existing || ev.date < existing.date) {
      byTitle.set(key, { title: base(ev.title), date: ev.date });
    }
  }

  return [...byTitle.entries()]
    .map(([key, v]) => ({
      id: `school-${key.replace(/\s+/g, "-")}`,
      title: v.title,
      date: v.date,
      sticker: "school",
      memberId: null as null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
