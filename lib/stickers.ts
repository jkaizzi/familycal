// Sticker keys map to SVGs in public/stickers/<key>.svg — one coherent
// hand-drawn set bundled with the app (no hotlinking).

export const STICKER_KEYS = [
  "swimming",
  "soccer",
  "groceries",
  "school",
  "music",
  "doctor",
  "family",
  "travel",
  "star",
  "dinner",
  "birthday",
  "tooth",
  "heart",
  "plant",
  "pet",
  "clock",
  "home",
  "work",
  "camp",
  "out",
  "sun",
  "partly-cloudy",
  "cloud",
  "rain",
  "snow",
  "storm",
  "fog",
  "moon",
] as const;

export type StickerKey = (typeof STICKER_KEYS)[number];

const EVENT_RULES: [RegExp, StickerKey][] = [
  [/swim|pool|aquatic/i, "swimming"],
  [/soccer|football|basketball|baseball|hockey|practice|game|gym|karate|dance class/i, "soccer"],
  [/grocer|shopping|market|costco|errand/i, "groceries"],
  [/school|class|homework|pta|pickup|drop.?off|teacher|tutoring/i, "school"],
  [/music|piano|guitar|violin|choir|band|recital|dance/i, "music"],
  [/doctor|dentist|dr\.|pediatric|checkup|appointment|vaccine|orthodont/i, "doctor"],
  [/grandma|grandpa|nana|papa|aunt|uncle|cousin|family|visit/i, "family"],
  [/flight|trip|travel|airport|vacation|drive to|road trip|hotel/i, "travel"],
  [/dinner|lunch|breakfast|brunch|restaurant|cook/i, "dinner"],
  [/birthday|b-day|party/i, "birthday"],
  [/tooth|dentist/i, "tooth"],
  [/camp/i, "camp"],
];

export function stickerForEvent(title: string): StickerKey {
  for (const [re, key] of EVENT_RULES) {
    if (re.test(title)) return key;
  }
  return "star";
}

export function stickerForStatus(status: string): StickerKey {
  const s = status.toLowerCase();
  if (s.includes("home")) return "home";
  if (s.includes("work")) return "work";
  if (s.includes("school")) return "school";
  if (s.includes("swim")) return "swimming";
  if (s.includes("camp")) return "camp";
  if (s.includes("out")) return "out";
  return "star";
}

/** Open-Meteo WMO weather code → sticker + friendly label. */
export function weatherSticker(code: number, isDay: boolean): { key: StickerKey; label: string } {
  if (code === 0) return { key: isDay ? "sun" : "moon", label: isDay ? "Sunny" : "Clear" };
  if (code === 1 || code === 2) return { key: isDay ? "partly-cloudy" : "moon", label: "Partly Cloudy" };
  if (code === 3) return { key: "cloud", label: "Cloudy" };
  if (code === 45 || code === 48) return { key: "fog", label: "Foggy" };
  if (code >= 51 && code <= 57) return { key: "rain", label: "Drizzle" };
  if (code >= 61 && code <= 67) return { key: "rain", label: "Rainy" };
  if (code >= 71 && code <= 77) return { key: "snow", label: "Snowy" };
  if (code >= 80 && code <= 82) return { key: "rain", label: "Showers" };
  if (code === 85 || code === 86) return { key: "snow", label: "Snow Showers" };
  if (code >= 95) return { key: "storm", label: "Stormy" };
  return { key: "cloud", label: "Cloudy" };
}
