"use client";

import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import type { SlowData } from "./types";
import { Card, Sticker, StickyNote } from "./bits";
import {
  tomorrowEvents,
  fmtTime,
  countdownTiles,
  sleepsLabel,
  eventBadge,
} from "./eventUtils";

export { activeMode } from "@/lib/modes";

export function Badge({ kind }: { kind: "new" | "moved" | null }) {
  if (!kind) return null;
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black uppercase tracking-wider ${
        kind === "new" ? "bg-pastel-pink text-[#a44a6b]" : "bg-pastel-yellow text-[#8a6d2f]"
      }`}
    >
      {kind}
    </span>
  );
}

/** Sticky-note countdown tiles ("12 sleeps until Rwanda!"). */
export function CountdownTiles({
  data,
  now,
  className = "",
}: {
  data: SlowData;
  now: DateTime;
  className?: string;
}) {
  const tiles = countdownTiles(data.countdowns, data.members, data.timezone, now);
  if (tiles.length === 0) return null;
  return (
    <div className={`flex gap-3 justify-center ${className}`}>
      {tiles.map((t, i) => (
        <StickyNote
          key={t.key}
          tilt={i % 2 === 0 ? -2 : 2}
          className="flex-1 max-w-[230px] min-h-[92px] flex items-center justify-center"
        >
          <span className="flex items-center gap-2.5 px-1">
            <Sticker name={t.sticker} className="w-10 h-10 shrink-0" />
            <span className="text-left leading-tight">
              <span className="block font-display text-2xl text-ink">{t.title}</span>
              <span
                className="block font-display text-xl"
                style={{ color: t.color ?? "#c25e5e" }}
              >
                {sleepsLabel(t.daysToGo)}
              </span>
            </span>
          </span>
        </StickyNote>
      ))}
    </div>
  );
}

/** Evening panel: tomorrow's weather, first events, and dinner. */
export function TomorrowCard({ data, now }: { data: SlowData; now: DateTime }) {
  const { allDay, timed } = tomorrowEvents(data.calendar.events, data.timezone, now);
  const shown = timed.slice(0, 5);
  const tomorrowDow = (now.setZone(data.timezone).weekday % 7) + 1;
  const dinnerTomorrow = data.dinnerWeek.find((d) => d.dayOfWeek === tomorrowDow % 7);
  const w = data.weather?.tomorrow;

  return (
    <Card title="Tomorrow" icon="🌅" band="lavender">
      {w && (
        <div className="flex items-center gap-2 mb-2 text-lg font-bold text-ink-soft">
          <Sticker name={w.sticker} className="w-8 h-8" />
          {w.label} · <span className="tabular">{w.high}°/{w.low}°</span>
        </div>
      )}
      {allDay.slice(0, 2).map((e) => (
        <span
          key={e.id}
          className="inline-flex items-center gap-1.5 rounded-full bg-pastel-lavender/60 px-3 py-1 text-base font-bold mb-1.5 mr-1.5"
        >
          <Sticker name={e.stickerKey} className="w-5 h-5" />
          {e.title}
        </span>
      ))}
      {shown.length === 0 ? (
        <p className="font-display text-3xl text-ink-soft text-center mt-4">
          A free day tomorrow ⭐
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {shown.map((e) => (
            <li key={e.id} className="flex items-center gap-2.5 min-w-0">
              <span className="tabular text-base font-extrabold text-ink-soft w-[76px] shrink-0">
                {fmtTime(e.start, data.timezone, data.clockFormat)}
              </span>
              <Sticker name={e.stickerKey} className="w-7 h-7 shrink-0" />
              <span className="text-lg font-bold truncate flex-1">{e.title}</span>
              <Badge kind={eventBadge(e, now)} />
            </li>
          ))}
        </ul>
      )}
      {dinnerTomorrow?.main && (
        <div className="mt-auto pt-2 flex items-center gap-2 text-lg font-bold text-ink-soft">
          <Sticker name="dinner" className="w-7 h-7" />
          Dinner: {dinnerTomorrow.main}
        </div>
      )}
    </Card>
  );
}

/**
 * Ambient mode: full-bleed photo slideshow with blur-fill, warm-dimmed,
 * with just a clock and tomorrow's first event. The "furniture" mode.
 */
export function AmbientMode({ data, now }: { data: SlowData; now: DateTime }) {
  const local = now.setZone(data.timezone);
  const clock =
    data.clockFormat === "24h" ? local.toFormat("HH:mm") : local.toFormat("h:mm");
  const photos = data.photos.family.length
    ? data.photos.family
    : data.photos.pet;

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (photos.length < 2) return;
    const tick = () => setIdx(Math.floor(Date.now() / 60_000) % photos.length);
    tick();
    const t = setInterval(tick, 10_000);
    return () => clearInterval(t);
  }, [photos.length]);

  const { timed } = tomorrowEvents(data.calendar.events, data.timezone, now);
  const first = timed[0];

  return (
    <div className="fixed inset-0 bg-[#211c15] overflow-hidden">
      {photos.length === 0 ? (
        <div className="paper-bg evening absolute inset-0" />
      ) : (
        photos.map((u, i) => (
          <div
            key={u}
            className={`fade-img absolute inset-0 ${i === idx ? "opacity-100" : "opacity-0"}`}
          >
            {/* blur-fill behind, contained photo in front */}
            <div
              className="absolute inset-0 bg-center bg-cover blur-2xl scale-110 opacity-60"
              style={{ backgroundImage: `url("${u}")` }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={u}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain"
            />
          </div>
        ))
      )}
      {/* warm dim wash */}
      <div className="absolute inset-0 bg-[#3a2a10]/25 pointer-events-none" />

      <div className="absolute bottom-8 left-10 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]">
        <span className="tabular text-[110px] font-extrabold text-[#f7ecd9]">{clock}</span>
        <div className="font-display text-4xl text-[#f0e2c8] mt-1">
          {local.toFormat("cccc, LLLL d")}
        </div>
      </div>

      {first && (
        <div className="absolute bottom-10 right-10 flex items-center gap-3 rounded-2xl bg-[#241d12]/70 px-5 py-3 backdrop-blur-sm">
          <Sticker name={first.stickerKey} className="w-9 h-9" />
          <span className="text-[#f0e2c8] leading-tight">
            <span className="block text-sm font-extrabold uppercase tracking-widest opacity-70">
              Tomorrow
            </span>
            <span className="block text-xl font-bold">
              {fmtTime(first.start, data.timezone, data.clockFormat)} · {first.title}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
