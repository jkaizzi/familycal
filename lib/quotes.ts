import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { photosDir } from "./photos";

export type DisplayQuote = {
  text: string;
  author: string | null;
  imageFile: string | null;
  source: "zenquotes" | "dummyjson" | "mine";
};

/** Which rotation slot are we in (changes every `hours`). Exported for tests. */
export function quoteSlot(nowMs: number, hours: number): number {
  const h = Math.max(1, hours || 4);
  return Math.floor(nowMs / (h * 3_600_000));
}

/** Deterministic pick from the family's own quotes for a slot. Exported for tests. */
export function pickOwnQuote<T>(items: T[], slot: number): T | null {
  if (items.length === 0) return null;
  let h = 0x811c9dc5;
  const s = `own:${slot}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return items[(h >>> 0) % items.length];
}

type Cache = { slot: number; quote: DisplayQuote };
const g = globalThis as unknown as { __quoteCache?: Cache };

const UA = "FamilyHub/1.0 (self-hosted family dashboard)";

async function fetchInternetQuote(): Promise<Omit<DisplayQuote, "imageFile"> | null> {
  if (process.env.QUOTES_OFFLINE === "1") return null; // hermetic tests/CI
  // ZenQuotes free tier (attribution rendered on the card when used).
  try {
    const res = await fetch("https://zenquotes.io/api/random", {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const j = await res.json();
      const q = Array.isArray(j) ? j[0] : null;
      if (q?.q && q.q.length < 220 && !/zenquotes/i.test(q.q)) {
        return { text: q.q, author: q.a || null, source: "zenquotes" };
      }
    }
  } catch {
    // fall through
  }
  try {
    const res = await fetch("https://dummyjson.com/quotes/random", {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const j = await res.json();
      if (j?.quote && j.quote.length < 220) {
        return { text: j.quote, author: j.author || null, source: "dummyjson" };
      }
    }
  } catch {
    // fall through
  }
  return null;
}

async function fetchQuoteImage(slot: number): Promise<string | null> {
  if (process.env.QUOTES_OFFLINE === "1") return null;
  try {
    const res = await fetch(`https://picsum.photos/seed/fh-${slot}/900/540`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const out = await sharp(buf).webp({ quality: 78 }).toBuffer();
    const file = `quote-${slot}-${crypto.randomBytes(4).toString("hex")}.webp`;
    await fs.writeFile(path.join(photosDir(), file), out);
    // Sweep older quote images so the dir doesn't grow forever.
    const dir = await fs.readdir(photosDir());
    await Promise.all(
      dir
        .filter((f) => f.startsWith("quote-") && f !== file)
        .map((f) => fs.unlink(path.join(photosDir(), f)).catch(() => {}))
    );
    return file;
  } catch {
    return null;
  }
}

/**
 * The quote for the current rotation slot. Alternates between internet
 * quotes and the family's own (odd slots, when any exist); falls back to
 * own/seeded quotes when offline. Image is fetched once per slot and served
 * locally — the TV never hotlinks.
 */
export async function getQuote(
  rotationHours: number,
  ownQuotes: { text: string }[]
): Promise<DisplayQuote> {
  const slot = quoteSlot(Date.now(), rotationHours);
  if (g.__quoteCache?.slot === slot) return g.__quoteCache.quote;

  let quote: DisplayQuote | null = null;

  const own = pickOwnQuote(ownQuotes, slot);
  const preferOwn = ownQuotes.length > 0 && slot % 2 === 1;
  if (preferOwn && own) {
    quote = { text: own.text, author: null, source: "mine", imageFile: null };
  } else {
    const net = await fetchInternetQuote();
    if (net) quote = { ...net, imageFile: null };
    else if (own) quote = { text: own.text, author: null, source: "mine", imageFile: null };
  }
  if (!quote) {
    quote = {
      text: "The days are long, but the years are short.",
      author: null,
      source: "mine",
      imageFile: null,
    };
  }

  quote.imageFile = await fetchQuoteImage(slot);
  // Keep the previous image if this slot's fetch failed (offline resilience).
  if (!quote.imageFile && g.__quoteCache?.quote.imageFile) {
    quote.imageFile = g.__quoteCache.quote.imageFile;
  }

  g.__quoteCache = { slot, quote };
  return quote;
}
