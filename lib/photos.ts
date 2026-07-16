import path from "node:path";
import fs from "node:fs";

export function dataDir(): string {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data", "runtime");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function photosDir(): string {
  const dir = path.join(dataDir(), "photos");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
