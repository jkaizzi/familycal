import { describe, it, expect, vi } from "vitest";
import { subscribeDisplay, notifyDisplay } from "@/lib/displayBus";

describe("displayBus", () => {
  it("delivers events to subscribers and stops after unsubscribe", () => {
    const seen: string[] = [];
    const unsub = subscribeDisplay((ev) => seen.push(ev.kind));
    notifyDisplay({ kind: "slow" });
    notifyDisplay({ kind: "reload" });
    unsub();
    notifyDisplay({ kind: "slow" });
    expect(seen).toEqual(["slow", "reload"]);
  });

  it("drops listeners that throw instead of breaking others", () => {
    const bad = vi.fn(() => {
      throw new Error("boom");
    });
    const good = vi.fn();
    const unsubBad = subscribeDisplay(bad);
    const unsubGood = subscribeDisplay(good);
    notifyDisplay({ kind: "slow" }); // bad throws, gets dropped
    notifyDisplay({ kind: "slow" });
    expect(bad).toHaveBeenCalledTimes(1);
    expect(good).toHaveBeenCalledTimes(2);
    unsubBad();
    unsubGood();
  });
});
