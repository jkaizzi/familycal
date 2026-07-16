import { prisma } from "./db";

export type ScheduleWindow = {
  days: number[]; // 0 = Sunday ... 6 = Saturday
  on: string; // "06:30"
  off: string; // "08:30"
};

export type DisplayMode = "morning" | "day" | "evening" | "ambient";
export type DayMode = { start: string; mode: DisplayMode }; // start "HH:mm"

/** Manual power override: wins over scheduleWindows until it expires. */
export type DisplayOverride = {
  state: "on" | "off";
  until: string | null; // ISO instant; null = until cleared
} | null;

export type Settings = {
  familyName: string;
  location: { lat: number; lon: number; label: string };
  timezone: string;
  displayToken: string;
  clockFormat: "12h" | "24h";
  tempUnit: "F" | "C";
  photoRotationMinutes: number;
  eveningMode: { enabled: boolean; startHour: number };
  theme: "light" | "dark" | "auto"; // auto = dark during the evening-mode window
  quoteRotationHours: number;
  displayOverride: DisplayOverride;
  sleepScreen: "black" | "clock"; // what an "off" screen shows if the TV stays on
  statusBanner: string;
  scheduleWindows: ScheduleWindow[];
  dayModes: DayMode[];
  allowlist: string[];
};

export const DEFAULT_SETTINGS: Settings = {
  familyName: "Sunny Family",
  location: { lat: 40.7128, lon: -74.006, label: "New York, NY" },
  timezone: "America/New_York",
  displayToken: "",
  clockFormat: "12h",
  tempUnit: "F",
  photoRotationMinutes: 30,
  eveningMode: { enabled: true, startHour: 20 },
  theme: "light",
  quoteRotationHours: 4,
  displayOverride: null,
  sleepScreen: "black",
  statusBanner: "",
  scheduleWindows: [
    { days: [0, 1, 2, 3, 4, 5, 6], on: "06:30", off: "08:30" },
    { days: [0, 1, 2, 3, 4, 5, 6], on: "15:00", off: "20:00" },
  ],
  dayModes: [
    { start: "06:00", mode: "morning" },
    { start: "09:30", mode: "day" },
    { start: "19:30", mode: "evening" },
    { start: "21:00", mode: "ambient" },
  ],
  allowlist: [],
};

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany();
  const out: Settings = structuredClone(DEFAULT_SETTINGS);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  for (const key of Object.keys(out) as (keyof Settings)[]) {
    if (map[key] !== undefined) {
      try {
        (out as Record<string, unknown>)[key] = JSON.parse(map[key]);
      } catch {
        // keep default on parse failure
      }
    }
  }
  // Env-configured admin emails are always allowlisted.
  for (const env of [process.env.ADMIN_EMAIL_1, process.env.ADMIN_EMAIL_2]) {
    if (env && !out.allowlist.includes(env.toLowerCase())) {
      out.allowlist.push(env.toLowerCase());
    }
  }
  return out;
}

export async function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K]
): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    update: { value: JSON.stringify(value) },
    create: { key, value: JSON.stringify(value) },
  });
}
