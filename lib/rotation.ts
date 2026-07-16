// Deterministic daily rotation: same date + salt always picks the same item,
// so the TV never shuffles content mid-day or across reloads.

/** FNV-1a 32-bit hash. */
function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Pick index for a given local date key ("2026-07-11") and content kind. */
export function dailyIndex(dateKey: string, salt: string, length: number): number {
  if (length <= 0) return 0;
  return hash(`${salt}:${dateKey}`) % length;
}

export function pickDaily<T>(items: T[], dateKey: string, salt: string): T | null {
  if (items.length === 0) return null;
  return items[dailyIndex(dateKey, salt, items.length)];
}
