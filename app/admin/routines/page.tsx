"use client";

import useSWR from "swr";
import { useState } from "react";
import { Section, Button, Input, Select, Toggle, api } from "@/components/admin/ui";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Step = { label: string; sticker: string; minutes?: number | null };
type Routine = {
  id: string;
  name: string;
  memberId: string | null;
  days: string;
  start: string;
  end: string;
  steps: string;
  enabled: boolean;
};
type Member = { id: string; name: string };

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const STEP_STICKERS: [string, string][] = [
  ["sun", "☀ Wake up"],
  ["dinner", "🍳 Eat"],
  ["tooth", "🦷 Brush teeth"],
  ["home", "👕 Get dressed"],
  ["school", "🎒 Pack bag"],
  ["swimming", "🛁 Bath"],
  ["music", "🎵 Music"],
  ["plant", "🪴 Chores"],
  ["heart", "♥ Hugs"],
  ["star", "⭐ Free play"],
  ["clock", "⏰ Ready check"],
  ["moon", "🌙 Lights out"],
];

function parseSteps(json: string): Step[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function parseDays(json: string): number[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function RoutineEditor({
  routine,
  members,
  onSaved,
}: {
  routine: Routine;
  members: Member[];
  onSaved: () => void;
}) {
  const [steps, setSteps] = useState<Step[]>(parseSteps(routine.steps));
  const days = parseDays(routine.days);

  const patch = async (body: Record<string, unknown>) => {
    await api(`/api/admin/routines/${routine.id}`, "PATCH", body);
    onSaved();
  };
  const saveSteps = async (next: Step[]) => {
    setSteps(next);
    await api(`/api/admin/routines/${routine.id}`, "PATCH", { steps: next });
    onSaved();
  };

  return (
    <div className="border border-stone-100 rounded-xl p-3 mb-3">
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <Input
          defaultValue={routine.name}
          className="w-44 font-bold"
          onBlur={(e) => e.target.value !== routine.name && patch({ name: e.target.value })}
        />
        <Select
          value={routine.memberId ?? ""}
          onChange={(e) => patch({ memberId: e.target.value || null })}
        >
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
        <input
          type="time"
          defaultValue={routine.start}
          onBlur={(e) => e.target.value !== routine.start && patch({ start: e.target.value })}
          className="rounded-xl border border-stone-200 px-2 py-1.5 text-sm"
        />
        <span className="text-stone-400 text-sm">to</span>
        <input
          type="time"
          defaultValue={routine.end}
          onBlur={(e) => e.target.value !== routine.end && patch({ end: e.target.value })}
          className="rounded-xl border border-stone-200 px-2 py-1.5 text-sm"
        />
        <div className="flex gap-1">
          {DAY_LABELS.map((d, di) => (
            <button
              key={d}
              onClick={() =>
                patch({
                  days: days.includes(di) ? days.filter((x) => x !== di) : [...days, di].sort(),
                })
              }
              className={`w-7 h-7 rounded-full text-xs font-bold ${
                days.includes(di) ? "bg-amber-300 text-stone-800" : "bg-stone-100 text-stone-400"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <Toggle checked={routine.enabled} label="On" onChange={(v) => patch({ enabled: v })} />
        <Button
          kind="danger"
          onClick={async () => {
            if (!confirm(`Delete "${routine.name}"?`)) return;
            await api(`/api/admin/routines/${routine.id}`, "DELETE");
            onSaved();
          }}
        >
          ✕
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        {steps.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-xs text-stone-400 w-5">{i + 1}.</span>
            <Select
              value={s.sticker}
              className="w-40 text-xs"
              onChange={(e) => {
                const next = [...steps];
                next[i] = { ...s, sticker: e.target.value };
                saveSteps(next);
              }}
            >
              {STEP_STICKERS.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              defaultValue={s.label}
              className="flex-1"
              onBlur={(e) => {
                if (e.target.value === s.label) return;
                const next = [...steps];
                next[i] = { ...s, label: e.target.value };
                saveSteps(next);
              }}
            />
            <Input
              type="number"
              defaultValue={s.minutes ?? ""}
              placeholder="min"
              className="w-16 text-xs"
              onBlur={(e) => {
                const minutes = e.target.value ? Number(e.target.value) : null;
                if (minutes === (s.minutes ?? null)) return;
                const next = [...steps];
                next[i] = { ...s, minutes };
                saveSteps(next);
              }}
            />
            <button
              className="text-stone-400 px-1"
              onClick={() => i > 0 && saveSteps(steps.map((x, j) => (j === i - 1 ? steps[i] : j === i ? steps[i - 1] : x)))}
            >
              ↑
            </button>
            <Button kind="danger" onClick={() => saveSteps(steps.filter((_, j) => j !== i))}>
              ✕
            </Button>
          </div>
        ))}
        <Button
          kind="ghost"
          onClick={() => saveSteps([...steps, { label: "New step", sticker: "star", minutes: null }])}
        >
          + Step
        </Button>
      </div>
      <p className="text-xs text-stone-400 mt-2">
        Minutes are optional — steps without them split the window evenly. The TV highlights
        the current step by the clock.
      </p>
    </div>
  );
}

export default function RoutinesPage() {
  const { data: routines, mutate } = useSWR<Routine[]>("/api/admin/routines", fetcher);
  const { data: members } = useSWR<Member[]>("/api/admin/members", fetcher);

  return (
    <Section
      title="Routines"
      actions={
        <Button
          onClick={async () => {
            await api("/api/admin/routines", "POST", {
              name: "Morning Routine",
              steps: [
                { label: "Get dressed", sticker: "home" },
                { label: "Breakfast", sticker: "dinner" },
                { label: "Brush teeth", sticker: "tooth" },
                { label: "Pack bag", sticker: "school" },
              ],
            });
            mutate();
          }}
        >
          + Routine
        </Button>
      }
    >
      <p className="text-xs text-stone-500 mb-3">
        During its time window, a routine appears on the TV as a step strip with the current
        step highlighted — kids can follow it without anyone touching anything.
      </p>
      {(routines ?? []).map((r) => (
        <RoutineEditor key={r.id} routine={r} members={members ?? []} onSaved={mutate} />
      ))}
      {routines?.length === 0 && (
        <p className="text-sm text-stone-400">No routines yet — add a morning or bedtime one.</p>
      )}
    </Section>
  );
}
