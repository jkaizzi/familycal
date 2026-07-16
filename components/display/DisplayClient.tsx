"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import type { SlowData } from "./types";
import { HeaderBand } from "./HeaderBand";
import { ScheduleCard, NextUpCard, DinnerCard, PhotoCard, QuoteCard } from "./MainCards";
import { Stage, useViewport } from "./Stage";
import { Sticker, Polaroid, DoodleStar } from "./bits";
import {
  activeMode,
  AmbientMode,
  TomorrowCard,
  CountdownTiles,
} from "./ModeExtras";
import { RoutineStrips } from "./RoutineStrip";
import type { DisplayMode } from "@/lib/settings";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject()));

const SWR_OPTS = {
  keepPreviousData: true,
  revalidateOnFocus: false,
  shouldRetryOnError: true,
  errorRetryInterval: 30_000,
};

/** Below this width the fixed 1080p composition is swapped for a scrollable column. */
const STACK_BREAKPOINT = 820;

export function DisplayClient({
  token,
  forceMode,
  forceTheme,
  forceSleep,
}: {
  token: string;
  forceMode?: string;
  forceTheme?: string;
  forceSleep?: boolean;
}) {
  const { data: slow, error: slowErr, mutate } = useSWR<SlowData>(
    `/api/display/slow?token=${token}`,
    fetcher,
    { ...SWR_OPTS, refreshInterval: 5 * 60_000 }
  );

  const { w } = useViewport();
  const stacked = w < STACK_BREAKPOINT;

  // Push channel: admin edits invalidate instantly; also carries commands.
  // Skipped in pinned-preview mode (?mode=…) so screenshots/network settle.
  const [overrideMode, setOverrideMode] = useState<string | null>(null);
  const [powerCmd, setPowerCmd] = useState<"on" | "off" | null>(null);
  useEffect(() => {
    if (forceMode || forceSleep) return;
    const es = new EventSource(`/api/display/stream?token=${token}`);
    es.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data);
        if (ev.kind === "slow") mutate();
        else if (ev.kind === "reload") window.location.reload();
        else if (ev.kind === "mode") setOverrideMode(ev.mode === "auto" ? null : ev.mode);
        else if (ev.kind === "power") {
          setPowerCmd(ev.mode === "auto" ? null : (ev.mode as "on" | "off"));
          mutate(); // refresh screenOff so state survives the next reload
        }
      } catch {
        // ignore malformed frames
      }
    };
    return () => es.close();
  }, [token, mutate, forceMode, forceSleep]);

  // Local clock: tick every second, re-render minute-level widgets.
  const [now, setNow] = useState(() => DateTime.now());
  useEffect(() => {
    const t = setInterval(() => setNow(DateTime.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Nightly full reload at 3:30 to flush Chromium memory on the Pi.
  const reloadedFor = useRef<string | null>(null);
  useEffect(() => {
    const local = slow ? now.setZone(slow.timezone) : now;
    const key = local.toISODate();
    if (local.hour === 3 && local.minute === 30 && reloadedFor.current !== key) {
      reloadedFor.current = key;
      window.location.reload();
    }
  }, [now, slow]);

  // Hide the cursor after 3s idle.
  const [cursorHidden, setCursorHidden] = useState(true);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onMove = () => {
      setCursorHidden(false);
      clearTimeout(timer);
      timer = setTimeout(() => setCursorHidden(true), 3000);
    };
    window.addEventListener("mousemove", onMove);
    timer = setTimeout(() => setCursorHidden(true), 3000);
    return () => {
      window.removeEventListener("mousemove", onMove);
      clearTimeout(timer);
    };
  }, []);

  // Offline detection: browser events plus failing polls.
  const [browserOffline, setBrowserOffline] = useState(false);
  useEffect(() => {
    const update = () => setBrowserOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const offline = browserOffline || (!!slow && !!slowErr);

  if (!slow) {
    // First load only — after that SWR keeps previous data forever.
    return (
      <div className="paper-bg fixed inset-0 flex flex-col items-center justify-center gap-3 cursor-hidden">
        <span className="text-6xl">🏡</span>
        <p className="font-display text-5xl text-ink">Family Hub</p>
        <p className="text-xl text-ink-soft font-semibold">
          {slowErr ? "Waiting for the hub to answer…" : "Setting the table…"}
        </p>
      </div>
    );
  }

  const local = now.setZone(slow.timezone);
  const evening =
    slow.eveningMode.enabled &&
    (local.hour >= slow.eveningMode.startHour || local.hour < 5);
  const theme = forceTheme ?? slow.theme;
  const nightWindow = local.hour >= slow.eveningMode.startHour || local.hour < 6;
  const dark = theme === "dark" || (theme === "auto" && nightWindow);
  const themeClass = dark ? "theme-dark" : "";
  const stale = slow.weather?.stale || slow.calendar.stale;

  // Sleep: manual override (instant, via SSE) or the schedule saying "off".
  // The Pi cuts real power within a minute; this darkens the room right away.
  const asleep = forceSleep || (powerCmd ? powerCmd === "off" : slow.screenOff);
  if (asleep && !forceMode) {
    return <SleepScreen style={slow.sleepScreen} now={local} clockFormat={slow.clockFormat} />;
  }

  const glyphs = (
    <>
      {offline && (
        <svg
          viewBox="0 0 24 24"
          className="absolute bottom-2 right-2 w-6 h-6 opacity-40"
          fill="none"
          stroke="#2b2a28"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M2 8 a15 15 0 0 1 20 0 M5.5 12 a10 10 0 0 1 13 0 M9 15.5 a5 5 0 0 1 6 0" />
          <circle cx="12" cy="19" r="1.2" fill="#2b2a28" />
          <path d="M3 3 L21 21" stroke="#c25e5e" strokeWidth="2.5" />
        </svg>
      )}
      {stale && !offline && (
        <span
          className="absolute bottom-2 right-2 w-2.5 h-2.5 rounded-full bg-[#d9b96a] opacity-60"
          title="showing last saved data"
        />
      )}
    </>
  );

  if (stacked) {
    return (
      <div className={themeClass}>
        <StackedDisplay slow={slow} now={now} evening={evening} glyphs={glyphs} />
      </div>
    );
  }

  const mode = ((forceMode ?? overrideMode) as DisplayMode | undefined) ??
    activeMode(slow.dayModes, local);

  if (mode === "ambient") {
    return (
      <div className={`${themeClass} ${cursorHidden ? "cursor-hidden" : ""}`}>
        <AmbientMode data={slow} now={now} />
        {glyphs}
      </div>
    );
  }

  const hasCountdowns =
    slow.countdowns.length > 0 ||
    slow.members.some((m) => m.birthday); // tiles component filters to ≤30 days

  return (
    <Stage
      outerClassName={themeClass}
      className={`tv-root paper-bg relative flex flex-col gap-4 p-5 ${
        evening && !dark ? "evening" : ""
      } ${cursorHidden ? "cursor-hidden" : ""}`}
    >
      {/* Fixed scrapbook decor — placed once, never moves. */}
      <span className="tape tape-blue -left-5 top-56 rotate-[52deg] rounded-sm" />
      <span className="tape -right-5 bottom-40 rotate-[-48deg] rounded-sm" />
      <DoodleStar className="absolute left-8 bottom-4 w-8 h-8 rotate-12 opacity-80" />

      <HeaderBand data={slow} now={now} />

      <RoutineStrips data={slow} now={now} />

      {mode === "morning" ? (
        <div className="grid grid-cols-[1.5fr_1fr_1fr] gap-4 flex-1 min-h-0">
          <ScheduleCard data={slow} now={now} maxItems={13} />
          <NextUpCard data={slow} now={now} />
          <div className="flex flex-col gap-4 min-h-0">
            <PhotoCard data={slow} className="flex-1" compact={hasCountdowns} />
            <CountdownTiles data={slow} now={now} />
          </div>
        </div>
      ) : mode === "evening" ? (
        <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-4 flex-1 min-h-0">
          <ScheduleCard data={slow} now={now} maxItems={13} />
          <div className="flex flex-col gap-4 min-h-0">
            <QuoteCard data={slow} className="flex-1 min-h-0" />
            <DinnerCard data={slow} className="flex-1 min-h-0" />
          </div>
          <div className="flex flex-col gap-4 min-h-0">
            <TomorrowCard data={slow} now={now} />
            <CountdownTiles data={slow} now={now} />
            <PhotoCard data={slow} className="flex-1" compact />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-4 flex-1 min-h-0">
          <ScheduleCard data={slow} now={now} maxItems={13} />
          <div className="flex flex-col gap-4 min-h-0">
            <QuoteCard data={slow} className="flex-1 min-h-0" />
            <DinnerCard data={slow} className="flex-1 min-h-0" />
          </div>
          <div className="flex flex-col gap-4 min-h-0">
            <NextUpCard data={slow} now={now} />
            <PhotoCard data={slow} className="flex-1" compact={hasCountdowns} />
            <CountdownTiles data={slow} now={now} />
          </div>
        </div>
      )}

      {glyphs}
    </Stage>
  );
}

/**
 * "Screen off" rendering: pure black (default), or a barely-there clock for
 * midnight kitchen trips. The faint moon distinguishes sleep from a crash.
 */
function SleepScreen({
  style,
  now,
  clockFormat,
}: {
  style: "black" | "clock";
  now: DateTime;
  clockFormat: "12h" | "24h";
}) {
  return (
    <div className="fixed inset-0 bg-black cursor-hidden overflow-hidden">
      {style === "clock" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-[120px] font-bold text-[#4a4238] leading-none">
            {clockFormat === "24h" ? now.toFormat("HH:mm") : now.toFormat("h:mm")}
          </span>
          <span className="text-2xl text-[#332e27] mt-2">🌙</span>
        </div>
      ) : (
        <span className="absolute bottom-3 right-4 text-lg opacity-[0.12]">🌙</span>
      )}
    </div>
  );
}

/** Portrait / narrow screens: same cards, one scrollable column. */
function StackedDisplay({
  slow,
  now,
  evening,
  glyphs,
}: {
  slow: SlowData;
  now: DateTime;
  evening: boolean;
  glyphs: React.ReactNode;
}) {
  const local = now.setZone(slow.timezone);
  const clock =
    slow.clockFormat === "24h" ? local.toFormat("HH:mm") : local.toFormat("h:mm a");
  const w = slow.weather;
  const greeting =
    local.hour < 12 ? "Good Morning" : local.hour < 17 ? "Good Afternoon" : "Good Evening";
  const hourLabel = (iso: string) =>
    DateTime.fromISO(iso, { zone: slow.timezone }).toFormat(
      slow.clockFormat === "24h" ? "HH:00" : "h a"
    );

  return (
    <div className={`paper-bg min-h-screen ${evening ? "evening" : ""}`}>
      <div className="relative max-w-xl mx-auto flex flex-col gap-4 p-4 [&>section]:min-h-[200px]">
        {/* Compact header */}
        <header className="pt-2">
          <h1 className="font-display text-4xl leading-tight text-ink">
            {greeting}, {slow.familyName}!
          </h1>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <p className="text-base text-ink-soft font-semibold">
              {local.toFormat("ccc, LLL d")}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card border border-card-line shadow-sm px-3 py-1">
              <Sticker name="clock" className="w-4 h-4" />
              <span className="tabular text-base font-extrabold">{clock}</span>
            </span>
            {w && (
              <span className="inline-flex items-center gap-1.5">
                <Sticker name={w.sticker} className="w-8 h-8" />
                <span className="tabular text-xl font-extrabold">
                  {w.temperature}°{slow.tempUnit}
                </span>
                <span className="text-sm font-bold text-ink-soft">{w.condition}</span>
              </span>
            )}
          </div>
          {w && w.hourly.length > 0 && (
            <div className="flex gap-1.5 mt-2 overflow-x-auto">
              {w.hourly.map((hf) => (
                <div
                  key={hf.time}
                  className="flex flex-col items-center rounded-xl bg-card/80 border border-card-line px-2 py-1 min-w-[56px] shrink-0"
                >
                  <span className="text-[10px] font-extrabold text-ink-soft uppercase">
                    {hourLabel(hf.time)}
                  </span>
                  <Sticker name={hf.sticker} className="w-5 h-5" />
                  <span className="tabular text-xs font-extrabold">{hf.temp}°</span>
                </div>
              ))}
            </div>
          )}
        </header>

        <Polaroid
          urls={slow.photos.family}
          placeholder="family-placeholder"
          rotationMinutes={slow.photoRotationMinutes}
          tilt={-2}
          caption={`the ${slow.familyName.replace(/ family$/i, "")} crew ♡`}
          className="w-[220px] self-center"
          photoClassName="h-[170px]"
        />

        <ScheduleCard data={slow} now={now} />
        <NextUpCard data={slow} now={now} />
        <DinnerCard data={slow} />
        <QuoteCard data={slow} />

        {slow.photos.pet.length > 0 && (
          <Polaroid
            urls={slow.photos.pet}
            placeholder="pet-placeholder"
            rotationMinutes={slow.photoRotationMinutes}
            tilt={2}
            className="w-[140px] self-center"
            photoClassName="h-[100px]"
          />
        )}

        {glyphs}
      </div>
    </div>
  );
}

