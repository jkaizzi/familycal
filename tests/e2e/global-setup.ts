import { execSync } from "node:child_process";
import fs from "node:fs";
import { E2E_DB_DIR, E2E_DB_URL, E2E_TOKEN, E2E_ENV } from "./env";

/** Fresh isolated SQLite DB, seeded, with a fixed display token. */
export default async function globalSetup() {
  fs.rmSync(E2E_DB_DIR, { recursive: true, force: true });
  fs.mkdirSync(E2E_DB_DIR, { recursive: true });

  const env = { ...process.env, ...E2E_ENV };
  execSync("npx prisma db push --skip-generate", { env, stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "inherit" });

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient({ datasources: { db: { url: E2E_DB_URL } } });
  await prisma.setting.upsert({
    where: { key: "displayToken" },
    update: { value: JSON.stringify(E2E_TOKEN) },
    create: { key: "displayToken", value: JSON.stringify(E2E_TOKEN) },
  });
  // An always-active routine so the strip is visible whenever tests run.
  await prisma.routine.create({
    data: {
      name: "Morning Routine",
      memberId: null,
      days: JSON.stringify([0, 1, 2, 3, 4, 5, 6]),
      start: "00:00",
      end: "23:59",
      steps: JSON.stringify([
        { label: "Get dressed", sticker: "home" },
        { label: "Breakfast", sticker: "dinner" },
        { label: "Brush teeth", sticker: "tooth" },
      ]),
    },
  });
  await prisma.$disconnect();
}
