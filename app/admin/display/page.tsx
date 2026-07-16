"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, Select, Toggle, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Window = { days: number[]; on: string; off: string };
const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function DisplaySettingsPage() {
  const { data: s, mutate } = useSWR("/api/admin/settings", fetcher);
  const [copied, setCopied] = useState(false);

  if (!s) return <p className="text-sm text-stone-400">Loading…</p>;

  const kioskUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/display?token=${s.displayToken}`
      : "";

  const patch = async (body: Record<string, unknown>) => {
    await api("/api/admin/settings", "PATCH", body);
    mutate();
  };

  const setWindow = (i: number, w: Window | null) => {
    const windows: Window[] = [...s.scheduleWindows];
    if (w === null) windows.splice(i, 1);
    else windows[i] = w;
    patch({ scheduleWindows: windows });
  };

  return (
    <div>
      <Section title="Kiosk URL & token">
        <p className="text-xs text-stone-500 mb-2">
          Point the Pi&apos;s Chromium at this URL. Regenerating the token logs out every display.
        </p>
        <div className="flex gap-2 flex-wrap">
          <Input readOnly value={kioskUrl} className="flex-1 min-w-64 font-mono text-xs" />
          <Button
            kind="ghost"
            onClick={async () => {
              await navigator.clipboard.writeText(kioskUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied!" : "Copy"}
          </Button>
          <Button
            kind="danger"
            onClick={async () => {
              if (confirm("Regenerate the display token? The TV will need the new URL."))
                await patch({ regenerateDisplayToken: true });
            }}
          >
            Regenerate
          </Button>
        </div>
      </Section>

      <Section
        title="On / off schedule"
        actions={
          <Button
            kind="ghost"
            onClick={() =>
              patch({
                scheduleWindows: [
                  ...s.scheduleWindows,
                  { days: [0, 1, 2, 3, 4, 5, 6], on: "07:00", off: "20:00" },
                ],
              })
            }
          >
            + Window
          </Button>
        }
      >
        <p className="text-xs text-stone-500 mb-3">
          The Pi polls <code className="bg-stone-100 px-1 rounded">/api/display-schedule</code> and
          turns the TV on/off over HDMI-CEC within these windows ({s.timezone}).
        </p>
        <div className="flex flex-col gap-3">
          {(s.scheduleWindows as Window[]).map((w, i) => (
            <div key={i} className="flex items-center gap-2 flex-wrap border-b border-stone-100 pb-3">
              <div className="flex gap-1">
                {DAY_LABELS.map((d, di) => (
                  <button
                    key={d}
                    onClick={() =>
                      setWindow(i, {
                        ...w,
                        days: w.days.includes(di)
                          ? w.days.filter((x) => x !== di)
                          : [...w.days, di].sort(),
                      })
                    }
                    className={`w-8 h-8 rounded-full text-xs font-bold ${
                      w.days.includes(di)
                        ? "bg-amber-300 text-stone-800"
                        : "bg-stone-100 text-stone-400"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <input
                type="time"
                value={w.on}
                onChange={(e) => setWindow(i, { ...w, on: e.target.value })}
                className="rounded-xl border border-stone-200 px-2 py-1.5 text-sm"
              />
              <span className="text-stone-400 text-sm">to</span>
              <input
                type="time"
                value={w.off}
                onChange={(e) => setWindow(i, { ...w, off: e.target.value })}
                className="rounded-xl border border-stone-200 px-2 py-1.5 text-sm"
              />
              <Button kind="danger" onClick={() => setWindow(i, null)}>
                ✕
              </Button>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Layout by time of day"
        actions={
          <Button
            kind="ghost"
            onClick={() =>
              patch({
                dayModes: [...s.dayModes, { start: "12:00", mode: "day" }],
              })
            }
          >
            + Add
          </Button>
        }
      >
        <p className="text-xs text-stone-500 mb-3">
          The TV switches layout through the day: <b>morning</b> (schedule focus),{" "}
          <b>day</b> (dinner center), <b>evening</b> (tomorrow preview), <b>ambient</b>{" "}
          (photo frame + clock). Add <code className="bg-stone-100 px-1 rounded">?mode=ambient</code>{" "}
          to the display URL to preview one.
        </p>
        <div className="flex flex-col gap-2">
          {(s.dayModes as { start: string; mode: string }[])
            .map((m, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="time"
                  value={m.start}
                  onChange={(e) => {
                    const dayModes = [...s.dayModes];
                    dayModes[i] = { ...m, start: e.target.value };
                    patch({ dayModes });
                  }}
                  className="rounded-xl border border-stone-200 px-2 py-1.5 text-sm"
                />
                <Select
                  value={m.mode}
                  onChange={(e) => {
                    const dayModes = [...s.dayModes];
                    dayModes[i] = { ...m, mode: e.target.value };
                    patch({ dayModes });
                  }}
                >
                  <option value="morning">Morning (schedule focus)</option>
                  <option value="day">Day (dinner center)</option>
                  <option value="evening">Evening (tomorrow preview)</option>
                  <option value="ambient">Ambient (photo frame)</option>
                </Select>
                <Button
                  kind="danger"
                  onClick={() => {
                    const dayModes = [...s.dayModes];
                    dayModes.splice(i, 1);
                    patch({ dayModes });
                  }}
                >
                  ✕
                </Button>
              </div>
            ))}
        </div>
      </Section>

      <Section title="Display options">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-stone-700">
            Clock format
            <Select
              className="mt-1 w-full"
              value={s.clockFormat}
              onChange={(e) => patch({ clockFormat: e.target.value })}
            >
              <option value="12h">12-hour (8:14 PM)</option>
              <option value="24h">24-hour (20:14)</option>
            </Select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Temperature unit
            <Select
              className="mt-1 w-full"
              value={s.tempUnit}
              onChange={(e) => patch({ tempUnit: e.target.value })}
            >
              <option value="F">Fahrenheit</option>
              <option value="C">Celsius</option>
            </Select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Theme
            <Select
              className="mt-1 w-full"
              value={s.theme ?? "light"}
              onChange={(e) => patch({ theme: e.target.value })}
            >
              <option value="light">Light (cream paper)</option>
              <option value="dark">Dark (low-glare, always)</option>
              <option value="auto">Auto — dark during evening hours</option>
            </Select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            When asleep, show
            <Select
              className="mt-1 w-full"
              value={s.sleepScreen ?? "black"}
              onChange={(e) => patch({ sleepScreen: e.target.value })}
            >
              <option value="black">Pure black (max darkness)</option>
              <option value="clock">Very dim clock</option>
            </Select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Quote rotation
            <Select
              className="mt-1 w-full"
              value={String(s.quoteRotationHours ?? 4)}
              onChange={(e) => patch({ quoteRotationHours: Number(e.target.value) })}
            >
              <option value="1">Every hour</option>
              <option value="2">Every 2 hours</option>
              <option value="4">Every 4 hours</option>
              <option value="6">Every 6 hours</option>
              <option value="12">Twice a day</option>
              <option value="24">Daily</option>
            </Select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Photo rotation
            <Select
              className="mt-1 w-full"
              value={String(s.photoRotationMinutes)}
              onChange={(e) => patch({ photoRotationMinutes: Number(e.target.value) })}
            >
              <option value="1">Every minute</option>
              <option value="5">Every 5 minutes</option>
              <option value="15">Every 15 minutes</option>
              <option value="30">Every 30 minutes</option>
              <option value="60">Every hour</option>
              <option value="240">Every 4 hours</option>
              <option value="1440">Daily</option>
            </Select>
          </label>
          <div className="text-sm font-semibold text-stone-700">
            Evening mode
            <div className="mt-2 flex items-center gap-3">
              <Toggle
                checked={s.eveningMode.enabled}
                label="Warm & dim after"
                onChange={(v) => patch({ eveningMode: { ...s.eveningMode, enabled: v } })}
              />
              <Select
                value={String(s.eveningMode.startHour)}
                onChange={(e) =>
                  patch({ eveningMode: { ...s.eveningMode, startHour: Number(e.target.value) } })
                }
              >
                {[17, 18, 19, 20, 21, 22].map((h) => (
                  <option key={h} value={h}>
                    {h > 12 ? h - 12 : h}:00 PM
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Location & timezone">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-stone-700">
            Location label
            <Input
              className="mt-1"
              defaultValue={s.location.label}
              onBlur={(e) => patch({ location: { ...s.location, label: e.target.value } })}
            />
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Timezone (IANA)
            <Input
              className="mt-1"
              defaultValue={s.timezone}
              onBlur={(e) => e.target.value.trim() && patch({ timezone: e.target.value.trim() })}
            />
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Latitude
            <Input
              className="mt-1"
              type="number"
              defaultValue={s.location.lat}
              onBlur={(e) => patch({ location: { ...s.location, lat: Number(e.target.value) } })}
            />
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Longitude
            <Input
              className="mt-1"
              type="number"
              defaultValue={s.location.lon}
              onBlur={(e) => patch({ location: { ...s.location, lon: Number(e.target.value) } })}
            />
          </label>
        </div>
      </Section>
    </div>
  );
}
