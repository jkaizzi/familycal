import { describe, it, expect } from "vitest";
import { dailyIndex, pickDaily } from "@/lib/rotation";

describe("daily rotation", () => {
  it("is deterministic for the same date and salt", () => {
    expect(dailyIndex("2026-07-11", "joke", 100)).toBe(dailyIndex("2026-07-11", "joke", 100));
  });

  it("differs across salts so widgets don't sync up", () => {
    const byKind = ["joke", "fact", "kindness", "quote"].map((salt) =>
      dailyIndex("2026-07-11", salt, 1000)
    );
    expect(new Set(byKind).size).toBeGreaterThan(1);
  });

  it("stays within bounds and handles empty lists", () => {
    for (let d = 1; d <= 28; d++) {
      const i = dailyIndex(`2026-02-${String(d).padStart(2, "0")}`, "joke", 7);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(7);
    }
    expect(pickDaily([], "2026-07-11", "joke")).toBeNull();
    expect(pickDaily(["only"], "2026-07-11", "joke")).toBe("only");
  });
});
