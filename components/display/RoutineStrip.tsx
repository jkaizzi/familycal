"use client";

import { DateTime } from "luxon";
import type { SlowData } from "./types";
import { Sticker } from "./bits";
import { activeRoutines } from "@/lib/routines";

/**
 * Kid-facing routine strip: appears only during a routine's time window,
 * with the current step highlighted by clock time. Read-only by design.
 */
export function RoutineStrips({ data, now }: { data: SlowData; now: DateTime }) {
  const active = activeRoutines(data.routines, data.timezone, now);
  if (active.length === 0) return null;

  return (
    <div className={`grid gap-4 shrink-0 ${active.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {active.map(({ routine, currentStep }) => {
        const member = data.members.find((m) => m.id === routine.memberId);
        const color = member?.color ?? "#7EA8D9";
        return (
          <section
            key={routine.id}
            className="relative flex items-center gap-4 rounded-2xl bg-card border-2 shadow-[0_4px_16px_rgba(43,42,40,0.08)] px-5 py-3 h-[136px]"
            style={{ borderColor: color }}
          >
            <span className="tape -top-2.5 left-8 rotate-[-5deg] rounded-sm" />
            <div className="w-[200px] shrink-0 leading-tight">
              <div className="flex items-center gap-2">
                {member && (
                  <span
                    className="w-9 h-9 rounded-full grid place-items-center text-lg border-2"
                    style={{ borderColor: color, backgroundColor: `${color}33` }}
                  >
                    {member.avatar ?? "🙂"}
                  </span>
                )}
                <span className="font-display text-3xl" style={{ color: "#2b2a28" }}>
                  {member ? `${member.name}'s` : ""} {routine.name}
                </span>
              </div>
              <span className="tabular text-sm font-bold text-ink-soft">
                {routine.start} – {routine.end}
              </span>
            </div>

            <div className="flex-1 flex gap-3 min-w-0">
              {routine.steps.slice(0, 8).map((step, i) => {
                const state = i < currentStep ? "done" : i === currentStep ? "now" : "next";
                return (
                  <div
                    key={i}
                    className={`relative flex-1 max-w-[150px] rounded-xl border-2 px-2 py-1.5 flex flex-col items-center justify-center gap-1 transition-transform ${
                      state === "done"
                        ? "opacity-45 border-[#e7ddc9]"
                        : state === "now"
                          ? "scale-[1.06]"
                          : "border-card-line"
                    }`}
                    style={
                      state === "now"
                        ? { borderColor: color, backgroundColor: `${color}1f` }
                        : undefined
                    }
                  >
                    {state === "done" && (
                      <span className="absolute top-1 right-1.5 text-[#4f8f57] text-lg font-black">
                        ✓
                      </span>
                    )}
                    <Sticker name={step.sticker} className="w-11 h-11" />
                    <span className="text-[15px] font-bold leading-tight text-center truncate w-full">
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
