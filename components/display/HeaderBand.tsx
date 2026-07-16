"use client";

import { DateTime } from "luxon";
import type { SlowData } from "./types";
import { Sticker, DoodleHeart } from "./bits";

function greetingFor(hour: number): string {
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export function HeaderBand({ data, now }: { data: SlowData; now: DateTime }) {
  const local = now.setZone(data.timezone);
  const clock =
    data.clockFormat === "24h" ? local.toFormat("HH:mm") : local.toFormat("h:mm a");
  const w = data.weather;
  const morning = local.hour < 12;
  const sunEventISO = morning ? w?.sunrise : w?.sunset;
  const sunEvent = sunEventISO
    ? DateTime.fromISO(sunEventISO, { zone: data.timezone }).toFormat(
        data.clockFormat === "24h" ? "HH:mm" : "h:mm a"
      )
    : null;
  const hourLabel = (iso: string) =>
    DateTime.fromISO(iso, { zone: data.timezone }).toFormat(
      data.clockFormat === "24h" ? "HH:00" : "h a"
    );

  return (
    <div className="flex items-stretch gap-8 h-[150px] shrink-0 px-2">
      {/* Greeting */}
      <div className="relative flex-1 min-w-0 flex flex-col justify-center">
        <DoodleHeart className="absolute top-0 left-[430px] w-7 h-7 rotate-12" />
        <h1 className="font-display text-[60px] leading-[1.05] text-ink truncate">
          {greetingFor(local.hour)}, {data.familyName}!
        </h1>
        <div className="flex items-center gap-4 mt-1">
          <p className="text-2xl text-ink-soft font-semibold">
            {local.toFormat("cccc, LLLL d, yyyy")}
          </p>
          <span className="inline-flex items-center gap-2 rounded-full bg-card border border-card-line shadow-sm px-4 py-1.5">
            <Sticker name="clock" className="w-6 h-6" />
            <span className="tabular text-2xl font-extrabold">{clock}</span>
          </span>
          {data.schoolBadges.map((b) => (
            <span
              key={b.key}
              className="inline-flex items-center gap-2 rounded-full bg-pastel-pink border-2 border-[#e8a0b4] px-4 py-1.5 rotate-[-1deg]"
              title={b.title}
            >
              <Sticker name="school" className="w-6 h-6" />
              <span className="text-xl font-black tracking-wide text-[#a44a6b]">
                {b.label} {b.when}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Weather: current + the next few hours */}
      <div className="flex flex-col justify-center gap-2 shrink-0">
        {w ? (
          <>
            <div className="flex items-center gap-3">
              <Sticker name={w.sticker} className="w-16 h-16" />
              <div className="flex items-start">
                <span className="tabular text-5xl font-extrabold leading-none">
                  {w.temperature}
                </span>
                <span className="text-2xl font-bold">°{data.tempUnit}</span>
              </div>
              <div className="leading-tight">
                <div className="text-lg font-bold">{w.condition}</div>
                <div className="text-sm text-ink-soft font-semibold">
                  Feels like {w.feelsLike}° · ☔ {w.rainChance}%
                  {sunEvent && <> · {morning ? "☀ up" : "🌇"} {sunEvent}</>}
                </div>
              </div>
            </div>
            {w.hourly.length > 0 && (
              <div className="flex gap-1.5">
                {w.hourly.map((hf) => (
                  <div
                    key={hf.time}
                    className="flex flex-col items-center rounded-xl bg-card/80 border border-card-line px-2.5 py-1 min-w-[62px]"
                  >
                    <span className="text-xs font-extrabold text-ink-soft uppercase">
                      {hourLabel(hf.time)}
                    </span>
                    <Sticker name={hf.sticker} className="w-6 h-6" />
                    <span className="tabular text-sm font-extrabold">{hf.temp}°</span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Sticker name="partly-cloudy" className="w-16 h-16 opacity-60" />
            <span className="font-display text-3xl text-ink-soft">checking the sky…</span>
          </div>
        )}
      </div>
    </div>
  );
}
