import { getEvents, clearCalendarCache } from "./calendar";
import { notifyDisplay } from "./displayBus";

const INTERVAL_MS = 4 * 60 * 1000;

const g = globalThis as unknown as {
  __calWatch?: { timer: ReturnType<typeof setInterval>; lastHash: string };
};

function hashEvents(payload: Awaited<ReturnType<typeof getEvents>>): string {
  // id + updated timestamp is enough to detect adds, edits, and removals.
  return payload.events.map((e) => `${e.id}@${e.updatedAt ?? e.start}`).join("|");
}

/**
 * Server-side watcher: refetch Google/ICS every few minutes and push over
 * SSE when the event set actually changed — so a new calendar entry reaches
 * the TV without waiting for the client's next poll (and never needs a page
 * refresh). Started lazily by the first display request.
 */
export function ensureCalendarWatcher(timezone: string): void {
  if (g.__calWatch) return;
  g.__calWatch = {
    lastHash: "",
    timer: setInterval(async () => {
      try {
        clearCalendarCache();
        const payload = await getEvents(timezone);
        if (payload.stale) return; // fetch failed; keep last known state
        const hash = hashEvents(payload);
        if (g.__calWatch && hash !== g.__calWatch.lastHash) {
          const isFirst = g.__calWatch.lastHash === "";
          g.__calWatch.lastHash = hash;
          if (!isFirst) notifyDisplay({ kind: "slow" });
        }
      } catch {
        // never let the watcher crash the server
      }
    }, INTERVAL_MS),
  };
  // Don't keep the process alive just for the watcher (matters for tests/CLI).
  if (typeof g.__calWatch.timer === "object" && "unref" in g.__calWatch.timer) {
    g.__calWatch.timer.unref();
  }
}
