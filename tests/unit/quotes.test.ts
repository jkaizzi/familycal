import { describe, it, expect } from "vitest";
import { quoteSlot, pickOwnQuote } from "@/lib/quotes";

describe("quoteSlot", () => {
  it("changes every N hours and is stable within a slot", () => {
    const h4 = 4 * 3_600_000;
    const t0 = 1_800_000_000_000; // arbitrary epoch ms
    expect(quoteSlot(t0, 4)).toBe(quoteSlot(t0 + h4 - 1, 4));
    expect(quoteSlot(t0 + h4, 4)).toBe(quoteSlot(t0, 4) + 1);
  });

  it("guards against zero/invalid intervals", () => {
    expect(quoteSlot(1_800_000_000_000, 0)).toBe(quoteSlot(1_800_000_000_000, 4));
    expect(Number.isFinite(quoteSlot(1_800_000_000_000, NaN as unknown as number))).toBe(true);
  });
});

describe("pickOwnQuote", () => {
  const items = ["a", "b", "c", "d", "e"];

  it("is deterministic per slot and within bounds", () => {
    for (let slot = 0; slot < 50; slot++) {
      const pick = pickOwnQuote(items, slot);
      expect(pick).toBe(pickOwnQuote(items, slot));
      expect(items).toContain(pick!);
    }
  });

  it("varies across slots and handles empty lists", () => {
    const picks = new Set(Array.from({ length: 30 }, (_, s) => pickOwnQuote(items, s)));
    expect(picks.size).toBeGreaterThan(1);
    expect(pickOwnQuote([], 3)).toBeNull();
  });
});
