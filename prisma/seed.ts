import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

const CONTENT_DIR = path.join(process.cwd(), "data", "content");

function readPack<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, name), "utf8"));
}

async function upsertSetting(key: string, value: unknown, overwrite = false) {
  const existing = await prisma.setting.findUnique({ where: { key } });
  if (existing && !overwrite) return;
  await prisma.setting.upsert({
    where: { key },
    update: { value: JSON.stringify(value) },
    create: { key, value: JSON.stringify(value) },
  });
}

async function main() {
  // --- Settings ---
  await upsertSetting("familyName", "Sunny Family");
  await upsertSetting("location", { lat: 40.7128, lon: -74.006, label: "New York, NY" });
  await upsertSetting("timezone", "America/New_York");
  await upsertSetting("displayToken", crypto.randomBytes(24).toString("hex"));
  await upsertSetting("clockFormat", "12h");
  await upsertSetting("tempUnit", "F");
  await upsertSetting("photoRotationMinutes", 30);
  await upsertSetting("eveningMode", { enabled: true, startHour: 20 });
  await upsertSetting("statusBanner", "Everyone home by 7:00 PM");
  await upsertSetting("scheduleWindows", [
    { days: [0, 1, 2, 3, 4, 5, 6], on: "06:30", off: "08:30" },
    { days: [0, 1, 2, 3, 4, 5, 6], on: "15:00", off: "20:00" },
  ]);
  const allowlist = [process.env.ADMIN_EMAIL_1, process.env.ADMIN_EMAIL_2]
    .filter(Boolean)
    .map((e) => e!.toLowerCase());
  await upsertSetting("allowlist", allowlist);

  // --- Members ---
  if ((await prisma.member.count()) === 0) {
    await prisma.member.createMany({
      data: [
        { name: "Alex", roleLabel: "Dad", type: "PERSON", color: "#7EA8D9", birthday: "04-12", avatar: "👨", status: "At Work", statusKey: "work", sortOrder: 0 },
        { name: "Sam", roleLabel: "Mom", type: "PERSON", color: "#E8A0B4", birthday: "09-03", avatar: "👩", status: "Home", statusKey: "home", sortOrder: 1 },
        { name: "Riley", roleLabel: "Riley", type: "PERSON", color: "#B9A6E8", birthday: "06-21", avatar: "👧", status: "School", statusKey: "school", sortOrder: 2 },
        { name: "Charlie", roleLabel: "Charlie", type: "PERSON", color: "#F2C879", birthday: "11-30", avatar: "👦", status: "School", statusKey: "school", sortOrder: 3 },
      ],
    });
  }

  // --- Content packs ---
  if ((await prisma.contentItem.count()) === 0) {
    type Pack = { text: string; sticker?: string }[];
    const jokes = readPack<Pack>("jokes.json");
    const facts = readPack<Pack>("facts.json");
    const kindness = readPack<string[]>("kindness.json");
    const affirmations = readPack<string[]>("affirmations.json");
    const quotes = [
      "The days are long, but the years are short.",
      "Family: where life begins and love never ends.",
      "Together is our favorite place to be.",
      "Love grows best in little houses.",
      "We may not have it all together, but together we have it all.",
      "Home is where our story begins.",
    ];
    await prisma.contentItem.createMany({
      data: [
        ...jokes.map((j) => ({ kind: "JOKE", text: j.text, sticker: j.sticker ?? null })),
        ...facts.map((f) => ({ kind: "FACT", text: f.text, sticker: f.sticker ?? null })),
        ...kindness.map((text) => ({ kind: "KINDNESS", text })),
        ...affirmations.map((text) => ({ kind: "AFFIRMATION", text })),
        ...quotes.map((text) => ({ kind: "QUOTE", text })),
      ],
    });
  }

  // --- Sample dinner week ---
  if ((await prisma.dinnerDay.count()) === 0) {
    const week = [
      { dayOfWeek: 0, main: "Roast Chicken", side1: "Mashed Potatoes", side2: "Green Beans", ingredientsOnHand: true },
      { dayOfWeek: 1, main: "Spaghetti & Meatballs", side1: "Garlic Bread", side2: "Caesar Salad", ingredientsOnHand: true },
      { dayOfWeek: 2, main: "Taco Night!", side1: "Rice", side2: "Corn", side3: "Guacamole", ingredientsOnHand: true },
      { dayOfWeek: 3, main: "Sheet-Pan Salmon", side1: "Roasted Broccoli", side2: "Quinoa", ingredientsOnHand: false },
      { dayOfWeek: 4, main: "Homemade Pizza", side1: "Carrot Sticks", side2: "Fruit Salad", ingredientsOnHand: true },
      { dayOfWeek: 5, main: "Burgers on the Grill", side1: "Sweet Potato Fries", side2: "Coleslaw", ingredientsOnHand: false },
      { dayOfWeek: 6, main: "Breakfast for Dinner 🥞", side1: "Bacon", side2: "Berries", ingredientsOnHand: true },
    ];
    await prisma.dinnerDay.createMany({ data: week });
  }

  // --- Sample reminders ---
  if ((await prisma.reminder.count()) === 0) {
    const riley = await prisma.member.findFirst({ where: { name: "Riley" } });
    const alex = await prisma.member.findFirst({ where: { name: "Alex" } });
    await prisma.reminder.createMany({
      data: [
        { title: "Sign the field trip form", assigneeId: alex?.id ?? null },
        { title: "Pack swim bag", assigneeId: riley?.id ?? null },
        { title: "Water the plants" },
        { title: "Return library books" },
      ],
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
