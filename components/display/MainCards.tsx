"use client";

import { DateTime } from "luxon";
import type { SlowData, MemberLite } from "./types";
import { Card, Sticker, CountdownRing, Polaroid, DoodleStar, DoodleSquiggle } from "./bits";
import { todayEvents, nextUp, fmtTime, eventBadge } from "./eventUtils";
import { Badge } from "./ModeExtras";

function MemberDots({ ids, members }: { ids: string[]; members: MemberLite[] }) {
  return (
    <span className="flex gap-1 shrink-0">
      {ids.map((id) => {
        const m = members.find((x) => x.id === id);
        if (!m) return null;
        return (
          <span
            key={id}
            className="w-3.5 h-3.5 rounded-full border border-white shadow-sm"
            style={{ backgroundColor: m.color }}
            title={m.name}
          />
        );
      })}
    </span>
  );
}

export function ScheduleCard({
  data,
  now,
  maxItems = 6,
}: {
  data: SlowData;
  now: DateTime;
  maxItems?: number;
}) {
  const { allDay, timed } = todayEvents(data.calendar.events, data.timezone, now);
  const shown = timed.slice(0, maxItems);
  const more = timed.length - shown.length;

  return (
    <Card title="Today's Schedule" icon="📅" band="blue" taped>
      {allDay.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {allDay.slice(0, 3).map((e) => (
            <span
              key={e.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-pastel-blue/60 px-3 py-1 text-base font-bold"
            >
              <Sticker name={e.stickerKey} className="w-5 h-5" />
              {e.title}
            </span>
          ))}
        </div>
      )}
      {shown.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center gap-2 pb-4">
          <Sticker name="star" className="w-16 h-16" />
          <p className="font-display text-3xl text-ink-soft text-center">
            Nothing else today — go play! ⭐
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {shown.map((e) => (
            <li key={e.id} className="flex items-center gap-3 min-w-0">
              <span className="tabular text-lg font-extrabold text-ink-soft w-[86px] shrink-0">
                {fmtTime(e.start, data.timezone, data.clockFormat)}
              </span>
              <Sticker name={e.stickerKey} className="w-8 h-8 shrink-0" />
              <span className="text-xl font-bold truncate flex-1">{e.title}</span>
              <Badge kind={eventBadge(e, now)} />
              <MemberDots ids={e.memberIds} members={data.members} />
            </li>
          ))}
          {more > 0 && (
            <li className="text-base font-bold text-ink-soft pl-[98px]">
              +{more} more
            </li>
          )}
        </ul>
      )}
      {shown.length > 0 && shown.length <= 7 && (
        <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-3 opacity-90">
          <Sticker name="plant" className="w-14 h-14" />
          <span className="font-display text-3xl text-ink-soft">
            room for adventures! ⭐
          </span>
        </div>
      )}
    </Card>
  );
}

export function NextUpCard({
  data,
  now,
  className,
}: {
  data: SlowData;
  now: DateTime;
  className?: string;
}) {
  const next = nextUp(data.calendar.events, data.timezone, now);

  return (
    <Card title="Next Up" icon="⏰" band="green" className={className} taped>
      {!next ? (
        <div className="h-full flex flex-col items-center justify-center gap-2 pb-2">
          <Sticker name="heart" className="w-16 h-16" />
          <p className="font-display text-3xl text-ink-soft text-center">
            No plans — snuggle time! ♡
          </p>
        </div>
      ) : (
        <div className="h-full flex items-center gap-4">
          <CountdownRing targetISO={next.event.start} />
          <div className="flex-1 min-w-0">
            {next.isTomorrow && (
              <div className="text-sm font-extrabold uppercase tracking-widest text-ink-soft mb-0.5">
                Tomorrow
              </div>
            )}
            <div className="text-2xl font-extrabold leading-snug line-clamp-2">
              {next.event.title}
            </div>
            <div className="tabular text-lg font-bold text-ink-soft mt-0.5">
              {fmtTime(next.event.start, data.timezone, data.clockFormat)}
            </div>
            {next.event.note && (
              <div className="font-display text-2xl text-[#c25e5e] mt-1 leading-tight line-clamp-2">
                {next.event.note}
              </div>
            )}
          </div>
          <div className="bob shrink-0">
            <Sticker name={next.event.stickerKey} className="w-[104px] h-[104px]" />
          </div>
        </div>
      )}
    </Card>
  );
}

/** Rotating inspirational quote with a taped photo. */
export function QuoteCard({ data, className }: { data: SlowData; className?: string }) {
  const q = data.quote;
  return (
    <Card title="A Little Inspiration" icon="❝" band="yellow" className={className}>
      <div className="h-full flex flex-col items-center text-center min-h-0">
        {q.imageUrl && (
          <div className="relative w-[88%] bg-card p-1.5 shadow-[0_4px_12px_rgba(43,42,40,0.14)] rounded-sm rotate-[-0.8deg] mb-3 flex-1 min-h-0 flex flex-col">
            <span className="tape left-1/2 -translate-x-1/2 -top-3 rotate-[3deg] rounded-sm" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={q.imageUrl}
              alt=""
              draggable={false}
              className="w-full flex-1 min-h-0 object-cover"
            />
          </div>
        )}
        <p className="font-display text-[30px] leading-[1.15] text-ink px-2">“{q.text}”</p>
        {q.author && (
          <p className="text-lg font-bold text-ink-soft mt-1">— {q.author}</p>
        )}
        {q.source === "zenquotes" && (
          <span className="text-[10px] text-ink-soft/60 mt-0.5">quotes: zenquotes.io</span>
        )}
      </div>
    </Card>
  );
}

const SIDE_ICONS = ["plant", "groceries", "dinner"];

export function DinnerCard({
  data,
  className,
  large = false,
}: {
  data: SlowData;
  className?: string;
  large?: boolean;
}) {
  const d = data.dinner;
  const sides = d ? [d.side1, d.side2, d.side3].filter(Boolean) : [];

  const mealImage = (heightClass: string) =>
    d?.imageUrl && (
      <div className="relative w-full bg-card p-2 pb-2 shadow-[0_4px_12px_rgba(43,42,40,0.14)] rounded-sm rotate-[0.6deg]">
        <span className="tape left-1/2 -translate-x-1/2 -top-3 rotate-[-3deg] rounded-sm" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={d.imageUrl}
          alt=""
          draggable={false}
          className={`w-full object-cover ${heightClass}`}
        />
      </div>
    );

  return (
    <Card title="Dinner Tonight" icon="🍝" band="peach" className={className} taped={large}>
      {!d?.main ? (
        <div className="h-full flex flex-col items-center justify-center gap-2 pb-2">
          <Sticker name="dinner" className={`opacity-70 ${large ? "w-28 h-28" : "w-16 h-16"}`} />
          <p className="font-display text-3xl text-ink-soft">No dinner planned yet 🍳</p>
        </div>
      ) : large ? (
        <div className="h-full flex flex-col items-center text-center pt-2">
          {d.imageUrl ? (
            mealImage("h-[280px]")
          ) : (
            <Sticker name="dinner" className="w-44 h-44 mt-2" />
          )}
          <span className="font-display text-[50px] leading-[1.1] mt-3">{d.main}</span>
          <DoodleSquiggle className="w-36 h-5 mt-1" />
          <ul className="mt-4 flex flex-col gap-2">
            {sides.map((s, i) => (
              <li
                key={i}
                className="flex items-center justify-center gap-3 text-2xl font-bold text-ink-soft"
              >
                <Sticker name={SIDE_ICONS[i % SIDE_ICONS.length]} className="w-8 h-8" />
                {s}
              </li>
            ))}
          </ul>
          <div
            className={`${
              d.ingredientsOnHand || data.shoppingCount > 0 ? "" : "hidden"
            } mt-auto pb-1 flex items-center justify-center gap-5`}
          >
            {d.ingredientsOnHand && (
              <span className="flex items-center gap-2 text-xl font-bold text-[#4f8f57]">
                <span className="text-2xl">✓</span> All ingredients on hand
              </span>
            )}
            {data.shoppingCount > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-paper border border-card-line px-3 py-1 text-base font-bold text-ink-soft">
                🛒 {data.shoppingCount} on the list
              </span>
            )}
          </div>
          <DinnerWeekStrip
            data={data}
            className={d.ingredientsOnHand || data.shoppingCount > 0 ? "" : "mt-auto"}
          />
        </div>
      ) : (
        <div className="h-full flex flex-col min-h-0">
          <div className="flex items-center gap-4 min-h-0">
            {d.imageUrl && (
              <div className="relative shrink-0 bg-card p-1.5 shadow-[0_4px_12px_rgba(43,42,40,0.14)] rounded-sm rotate-[0.8deg]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={d.imageUrl}
                  alt=""
                  draggable={false}
                  className="w-[150px] h-[110px] object-cover"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                {!d.imageUrl && <Sticker name="dinner" className="w-11 h-11 shrink-0" />}
                <span className="font-display text-4xl leading-tight">{d.main}</span>
              </div>
              <ul className="mt-1.5 flex flex-col gap-0.5">
                {sides.map((s, i) => (
                  <li key={i} className="flex items-center gap-2 text-lg font-bold text-ink-soft">
                    <Sticker name={SIDE_ICONS[i % SIDE_ICONS.length]} className="w-5 h-5" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div
            className={`${
              d.ingredientsOnHand || data.shoppingCount > 0 ? "" : "hidden"
            } mt-auto pt-1 flex items-center gap-4`}
          >
            {d.ingredientsOnHand && (
              <span className="flex items-center gap-1.5 text-base font-bold text-[#4f8f57]">
                <span className="text-lg">✓</span> All ingredients on hand
              </span>
            )}
            {data.shoppingCount > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-paper border border-card-line px-2.5 py-0.5 text-sm font-bold text-ink-soft">
                🛒 {data.shoppingCount} on the list
              </span>
            )}
          </div>
          <DinnerWeekStrip
            data={data}
            className={`mt-1.5 ${d.ingredientsOnHand || data.shoppingCount > 0 ? "" : "mt-auto"}`}
          />
        </div>
      )}
    </Card>
  );
}

const DAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

/** Mon–Sun mini strip at the bottom of the dinner card. */
function DinnerWeekStrip({ data, className = "" }: { data: SlowData; className?: string }) {
  const week = data.dinnerWeek;
  if (!week.some((d) => d.main)) return null;
  const today = new Date().getDay(); // display tz ≈ family tz on the kiosk

  return (
    <div className={`w-full pt-2 border-t border-dashed border-card-line ${className}`}>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, i) => {
          const d = week.find((x) => x.dayOfWeek === i);
          const isToday = i === today;
          return (
            <div
              key={i}
              className={`rounded-lg px-1 py-1.5 text-center min-w-0 ${
                isToday ? "bg-pastel-peach/70" : ""
              }`}
            >
              <div
                className={`text-xs font-black ${isToday ? "text-ink" : "text-ink-soft/70"}`}
              >
                {DAY_INITIALS[i]}
              </div>
              {d?.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={d.imageUrl}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover mx-auto my-0.5 border border-white shadow-sm"
                />
              ) : (
                <div className="w-9 h-9 mx-auto my-0.5 grid place-items-center">
                  <Sticker
                    name="dinner"
                    className={`w-6 h-6 ${d?.main ? "opacity-70" : "opacity-20"}`}
                  />
                </div>
              )}
              <div className="text-[11px] font-bold leading-tight truncate text-ink-soft">
                {d?.main ?? "—"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Large taped polaroid as its own card slot — fills the column it's given. */
export function PhotoCard({
  data,
  className = "",
  compact = false,
}: {
  data: SlowData;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={`relative flex items-center justify-center min-h-0 py-2 ${className}`}>
      <Polaroid
        urls={data.photos.family}
        placeholder="family-placeholder"
        rotationMinutes={data.photoRotationMinutes}
        tilt={-2}
        caption={`the ${data.familyName.replace(/ family$/i, "")} crew ♡`}
        className={
          compact
            ? "w-[84%] max-w-[440px] h-[92%] flex flex-col"
            : "w-[96%] max-w-[560px] h-[96%] flex flex-col"
        }
        photoClassName="flex-1 min-h-0"
        captionClassName="text-2xl"
        padBottom="pb-10"
      />
      <DoodleStar className="absolute bottom-1 right-2 w-7 h-7 -rotate-12" />
    </div>
  );
}
