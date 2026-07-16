"use client";

import { useEffect, useState } from "react";

/** Bundled sticker illustration. */
export function Sticker({
  name,
  className = "w-8 h-8",
}: {
  name: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/stickers/${name}.svg`} alt="" draggable={false} className={className} />
  );
}

const BANDS: Record<string, string> = {
  blue: "bg-pastel-blue",
  green: "bg-pastel-green",
  peach: "bg-pastel-peach",
  yellow: "bg-pastel-yellow",
  lavender: "bg-pastel-lavender",
  pink: "bg-pastel-pink",
};

/** White scrapbook card with a pastel header band. */
export function Card({
  title,
  icon,
  band,
  children,
  className = "",
  taped = false,
}: {
  title: string;
  icon: string;
  band: keyof typeof BANDS;
  children: React.ReactNode;
  className?: string;
  taped?: boolean;
}) {
  return (
    <section
      className={`relative flex flex-col rounded-2xl bg-card border border-card-line shadow-[0_4px_16px_rgba(43,42,40,0.08)] min-h-0 ${className}`}
    >
      {taped && (
        <span className="tape tape-pink -top-2.5 -right-4 rotate-[38deg] rounded-sm z-10" />
      )}
      <header
        className={`${BANDS[band]} flex items-center gap-2.5 px-4 py-2 rounded-t-2xl shrink-0`}
      >
        <span className="grid place-items-center w-8 h-8 rounded-full bg-card/75 text-lg leading-none">
          {icon}
        </span>
        <h2 className="text-[15px] font-extrabold tracking-[0.14em] uppercase text-ink/75">
          {title}
        </h2>
      </header>
      <div className="flex-1 px-4 py-3 min-h-0 overflow-hidden">{children}</div>
    </section>
  );
}

/** Taped polaroid frame with cross-fading photos, deterministic tilt per slot. */
export function Polaroid({
  urls,
  placeholder,
  rotationMinutes,
  tilt,
  caption,
  className = "",
  photoClassName = "",
  captionClassName = "text-lg",
  padBottom = "pb-6",
}: {
  urls: string[];
  placeholder: string; // sticker name used before any photo is uploaded
  rotationMinutes: number;
  tilt: number; // degrees, fixed per slot — no layout shift
  caption?: string;
  className?: string;
  photoClassName?: string;
  captionClassName?: string;
  padBottom?: string;
}) {
  const [idx, setIdx] = useState(() =>
    urls.length ? Math.floor(Date.now() / (rotationMinutes * 60_000)) % urls.length : 0
  );

  useEffect(() => {
    if (urls.length < 2) return;
    const tick = () =>
      setIdx(Math.floor(Date.now() / (rotationMinutes * 60_000)) % urls.length);
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [urls.length, rotationMinutes]);

  return (
    <div
      className={`relative bg-card p-2 ${padBottom} shadow-[0_5px_14px_rgba(43,42,40,0.16)] ${className}`}
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <span className="tape left-1/2 -translate-x-1/2 -top-3 rotate-[-4deg] rounded-sm" />
      <div className={`relative overflow-hidden bg-pastel-peach ${photoClassName}`}>
        {urls.length === 0 ? (
          <Sticker name={placeholder} className="w-full h-full object-cover" />
        ) : (
          urls.map((u, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={u}
              src={u}
              alt=""
              draggable={false}
              className={`fade-img absolute inset-0 w-full h-full object-cover ${
                i === idx ? "opacity-100" : "opacity-0"
              }`}
            />
          ))
        )}
      </div>
      {caption && (
        <div
          className={`absolute bottom-0.5 inset-x-0 text-center font-display text-ink-soft leading-none ${captionClassName}`}
        >
          {caption}
        </div>
      )}
    </div>
  );
}

/** Handwritten sticky note. */
export function StickyNote({
  text,
  tilt = 2,
  className = "",
  textClassName = "text-3xl",
  children,
}: {
  text?: string;
  tilt?: number;
  className?: string;
  textClassName?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`relative bg-sticky shadow-[0_4px_10px_rgba(43,42,40,0.14)] p-3 ${className}`}
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <span
        className="absolute bottom-0 right-0 w-0 h-0 border-l-[14px] border-t-[14px] border-l-transparent border-t-[#e8d97a]"
        style={{ filter: "drop-shadow(-1px -1px 1px rgba(43,42,40,0.08))" }}
      />
      {children ?? (
        <p className={`font-display text-ink text-center leading-tight ${textClassName}`}>
          {text}
        </p>
      )}
    </div>
  );
}

/** Live countdown ring toward a target time. */
export function CountdownRing({ targetISO }: { targetISO: string }) {
  const [remainMs, setRemainMs] = useState(() => new Date(targetISO).getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(
      () => setRemainMs(new Date(targetISO).getTime() - Date.now()),
      1000
    );
    return () => clearInterval(t);
  }, [targetISO]);

  const remain = Math.max(0, remainMs);
  const mins = Math.floor(remain / 60_000);
  const hrs = Math.floor(mins / 60);
  // Ring fills as the last hour runs out; beyond an hour it shows full.
  const frac = Math.min(1, remain / 3_600_000);
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <div className="relative w-[128px] h-[128px] shrink-0">
      <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
        <circle cx="64" cy="64" r={R} fill="none" stroke="#f0e9da" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={R}
          fill="none"
          stroke="#8fbf8f"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {hrs > 0 ? (
          <>
            <span className="tabular text-3xl font-extrabold">
              {hrs}
              <span className="text-xl">h</span> {mins % 60}
              <span className="text-xl">m</span>
            </span>
          </>
        ) : (
          <>
            <span className="tabular text-4xl font-extrabold">{mins}</span>
            <span className="text-sm font-bold text-ink-soft uppercase tracking-wide">
              min
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/** Tiny hand-drawn doodles, placed deterministically (never random per render). */
export function DoodleHeart({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path
        d="M12 20 C6 15 3 11.5 3 7.8 A4.3 4.3 0 0 1 11.6 6.5 A4.3 4.3 0 0 1 20.2 7.8 C20.2 11.5 18 15 12 20 Z"
        stroke="#e86a8a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoodleStar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path
        d="M12 3 l2.4 5.4 5.6 .6 -4.2 3.9 1.2 5.6 -5 -2.9 -5 2.9 1.2 -5.6 -4.2 -3.9 5.6 -.6 z"
        stroke="#f0b429"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoodleSquiggle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 12" className={className} fill="none">
      <path
        d="M2 8 Q8 2 14 8 T26 8 T38 8 T46 6"
        stroke="#8fb3d9"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
