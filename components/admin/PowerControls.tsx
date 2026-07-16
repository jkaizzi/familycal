"use client";

import useSWR from "swr";
import { useState } from "react";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

type Power = {
  override: { state: "on" | "off"; until: string | null } | null;
  shouldBeOnNow: boolean;
};

export function PowerControls() {
  const { data, mutate } = useSWR<Power>("/api/admin/display-power", fetcher, {
    refreshInterval: 60_000,
  });
  const [busy, setBusy] = useState(false);

  const act = async (action: string) => {
    setBusy(true);
    await fetch("/api/admin/display-power", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    mutate();
  };

  const status = !data
    ? "…"
    : data.override
      ? data.override.state === "off"
        ? `Sleeping${data.override.until ? ` until ${new Date(data.override.until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""} 🌙`
        : "Forced on 💡"
      : data.shouldBeOnNow
        ? "On (schedule) ✅"
        : "Off (schedule) 🌙";

  return (
    <div className="bg-white rounded-2xl border border-amber-100 shadow-sm p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-extrabold text-stone-800">Display power</h2>
        <span className="text-sm font-bold text-stone-500">{status}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          disabled={busy}
          onClick={() => act("off-morning")}
          className="rounded-xl bg-stone-800 text-white py-3 text-sm font-bold hover:bg-stone-700 disabled:opacity-40"
        >
          🌙 Off until morning
        </button>
        <button
          disabled={busy}
          onClick={() => act("off-1h")}
          className="rounded-xl bg-stone-100 text-stone-700 py-3 text-sm font-bold hover:bg-stone-200 disabled:opacity-40"
        >
          Off for 1 hour
        </button>
        <button
          disabled={busy}
          onClick={() => act("on")}
          className="rounded-xl bg-amber-200 text-stone-800 py-3 text-sm font-bold hover:bg-amber-300 disabled:opacity-40"
        >
          💡 Screen on
        </button>
        <button
          disabled={busy}
          onClick={() => act("auto")}
          className="rounded-xl bg-stone-100 text-stone-700 py-3 text-sm font-bold hover:bg-stone-200 disabled:opacity-40"
        >
          Follow schedule
        </button>
      </div>
      <p className="text-xs text-stone-400 mt-2">
        The page goes dark instantly; the TV itself powers off within a minute (via the Pi).
      </p>
    </div>
  );
}
