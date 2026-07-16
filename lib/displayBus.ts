// In-process event bus pushing invalidations/commands to connected displays
// over SSE. Single-process deployment (one Next.js server) is assumed.

export type DisplayEvent = {
  kind: "slow" | "reload" | "mode" | "power";
  mode?: string; // "mode": layout override or "auto"; "power": on|off|auto
};

type Listener = (ev: DisplayEvent) => void;

const g = globalThis as unknown as { __displayBus?: Set<Listener> };
const bus = (g.__displayBus ??= new Set<Listener>());

export function subscribeDisplay(fn: Listener): () => void {
  bus.add(fn);
  return () => bus.delete(fn);
}

/** Fire-and-forget: tell every connected display something changed. */
export function notifyDisplay(ev: DisplayEvent = { kind: "slow" }): void {
  for (const fn of bus) {
    try {
      fn(ev);
    } catch {
      bus.delete(fn);
    }
  }
}
