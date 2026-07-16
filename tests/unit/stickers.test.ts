import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { stickerForEvent, weatherSticker, STICKER_KEYS } from "@/lib/stickers";

describe("stickerForEvent", () => {
  it.each<[string, string]>([
    ["Swimming lesson", "swimming"],
    ["Soccer practice", "soccer"],
    ["Grocery run", "groceries"],
    ["School drop-off", "school"],
    ["Piano recital", "music"],
    ["Dentist — Riley", "doctor"],
    ["Visit Grandma", "family"],
    ["Flight to Kigali", "travel"],
    ["Riley's birthday party", "birthday"],
    ["Summer camp", "camp"],
    ["Completely unmatched event", "star"],
  ])("%s → %s", (title, key) => {
    expect(stickerForEvent(title)).toBe(key);
  });
});

describe("weatherSticker", () => {
  it("maps WMO codes day/night", () => {
    expect(weatherSticker(0, true).key).toBe("sun");
    expect(weatherSticker(0, false).key).toBe("moon");
    expect(weatherSticker(2, true).key).toBe("partly-cloudy");
    expect(weatherSticker(61, true).key).toBe("rain");
    expect(weatherSticker(75, true).key).toBe("snow");
    expect(weatherSticker(95, true).key).toBe("storm");
    expect(weatherSticker(45, true).key).toBe("fog");
    expect(weatherSticker(79, true).key).toBe("cloud"); // unmapped code → safe default
  });
});

describe("sticker assets", () => {
  it("every sticker key has a bundled SVG", () => {
    const dir = path.join(process.cwd(), "public", "stickers");
    for (const key of STICKER_KEYS) {
      expect(fs.existsSync(path.join(dir, `${key}.svg`)), `${key}.svg missing`).toBe(true);
    }
  });
});
