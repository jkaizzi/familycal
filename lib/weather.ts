import { DateTime } from "luxon";
import { weatherSticker, type StickerKey } from "./stickers";

export type HourForecast = {
  time: string; // ISO in local tz
  temp: number;
  sticker: StickerKey;
};

export type Weather = {
  temperature: number;
  feelsLike: number;
  condition: string;
  sticker: StickerKey;
  rainChance: number;
  high: number;
  low: number;
  sunrise: string; // ISO in local tz
  sunset: string;
  isDay: boolean;
  hourly: HourForecast[]; // the next few hours
  tomorrow: { high: number; low: number; sticker: StickerKey; label: string } | null;
  stale: boolean;
};

type Cache = { at: number; key: string; data: Weather };
const g = globalThis as unknown as { __weatherCache?: Cache };

const TTL_MS = 15 * 60 * 1000;

export async function getWeather(
  lat: number,
  lon: number,
  timezone: string,
  unit: "F" | "C"
): Promise<Weather | null> {
  const key = `${lat},${lon},${unit}`;
  const cached = g.__weatherCache;
  if (cached && cached.key === key && Date.now() - cached.at < TTL_MS) {
    return { ...cached.data, stale: false };
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,weather_code,is_day"
  );
  url.searchParams.set(
    "daily",
    "sunrise,sunset,precipitation_probability_max,temperature_2m_max,temperature_2m_min,weather_code"
  );
  url.searchParams.set("hourly", "temperature_2m,weather_code,is_day");
  url.searchParams.set("timezone", timezone);
  url.searchParams.set("forecast_days", "2");
  if (unit === "F") url.searchParams.set("temperature_unit", "fahrenheit");

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const j = await res.json();
    const isDay = j.current.is_day === 1;
    const { key: sticker, label } = weatherSticker(j.current.weather_code, isDay);

    // Next 6 full hours after now, in the family timezone.
    const nowLocal = DateTime.now().setZone(timezone);
    const hourly: HourForecast[] = (j.hourly?.time ?? [])
      .map((t: string, i: number) => ({ t, i }))
      .filter(({ t }: { t: string }) => DateTime.fromISO(t, { zone: timezone }) > nowLocal)
      .slice(0, 6)
      .map(({ t, i }: { t: string; i: number }) => ({
        time: t,
        temp: Math.round(j.hourly.temperature_2m[i]),
        sticker: weatherSticker(j.hourly.weather_code[i], j.hourly.is_day[i] === 1).key,
      }));

    const data: Weather = {
      temperature: Math.round(j.current.temperature_2m),
      feelsLike: Math.round(j.current.apparent_temperature),
      condition: label,
      sticker,
      rainChance: j.daily.precipitation_probability_max?.[0] ?? 0,
      high: Math.round(j.daily.temperature_2m_max[0]),
      low: Math.round(j.daily.temperature_2m_min[0]),
      sunrise: j.daily.sunrise[0],
      sunset: j.daily.sunset[0],
      isDay,
      hourly,
      tomorrow:
        j.daily.temperature_2m_max?.length > 1
          ? {
              high: Math.round(j.daily.temperature_2m_max[1]),
              low: Math.round(j.daily.temperature_2m_min[1]),
              ...(() => {
                const w = weatherSticker(j.daily.weather_code?.[1] ?? 3, true);
                return { sticker: w.key, label: w.label };
              })(),
            }
          : null,
      stale: false,
    };
    g.__weatherCache = { at: Date.now(), key, data };
    return data;
  } catch {
    // Serve last known data (any age) as stale rather than erroring the TV.
    if (cached && cached.key === key) return { ...cached.data, stale: true };
    return null;
  }
}
