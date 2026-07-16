import type { DateTime } from "luxon";

export type RoutineStep = { label: string; sticker: string; minutes?: number | null };

export type RoutineLite = {
  id: string;
  name: string;
  memberId: string | null;
  days: number[]; // 0 = Sunday
  start: string; // "06:45"
  end: string;
  steps: RoutineStep[];
};

export type ActiveRoutine = {
  routine: RoutineLite;
  elapsedMin: number;
  totalMin: number;
  currentStep: number; // index into steps
};

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Which step is "now"? Steps with explicit minutes consume that long; any
 * steps without minutes split the remaining window evenly. Clamped to the
 * last step once time runs past the plan.
 */
export function currentStepIndex(
  steps: RoutineStep[],
  elapsedMin: number,
  totalMin: number
): number {
  if (steps.length === 0) return -1;
  const explicit = steps.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
  const flexCount = steps.filter((s) => !s.minutes).length;
  const flexEach = flexCount > 0 ? Math.max(0, totalMin - explicit) / flexCount : 0;

  let cumulative = 0;
  for (let i = 0; i < steps.length; i++) {
    cumulative += steps[i].minutes ?? flexEach;
    if (elapsedMin < cumulative) return i;
  }
  return steps.length - 1;
}

/** Routines whose day + time window contain `now` (family timezone). */
export function activeRoutines(
  routines: RoutineLite[],
  timezone: string,
  now: DateTime,
  max = 2
): ActiveRoutine[] {
  const local = now.setZone(timezone);
  const minutes = local.hour * 60 + local.minute + local.second / 60;
  const today = local.weekday % 7;

  const out: ActiveRoutine[] = [];
  for (const r of routines) {
    if (!r.days.includes(today) || r.steps.length === 0) continue;
    const start = toMin(r.start);
    const end = toMin(r.end);
    if (end <= start) continue; // routines don't wrap midnight
    if (minutes < start || minutes >= end) continue;
    const elapsedMin = minutes - start;
    const totalMin = end - start;
    out.push({
      routine: r,
      elapsedMin,
      totalMin,
      currentStep: currentStepIndex(r.steps, elapsedMin, totalMin),
    });
  }
  return out.slice(0, max);
}

/** Parse the DB row's JSON columns defensively. */
export function parseRoutineRow(row: {
  id: string;
  name: string;
  memberId: string | null;
  days: string;
  start: string;
  end: string;
  steps: string;
}): RoutineLite | null {
  try {
    const days = JSON.parse(row.days);
    const steps = JSON.parse(row.steps);
    if (!Array.isArray(days) || !Array.isArray(steps)) return null;
    return { ...row, days, steps };
  } catch {
    return null;
  }
}
