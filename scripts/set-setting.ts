// usage: npx tsx set-setting.ts <key> <json-value> | delete <key>
import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const [key, raw] = process.argv.slice(2);
(async () => {
  if (raw === undefined) {
    await p.setting.deleteMany({ where: { key } });
    console.log("deleted", key);
  } else {
    // Accept raw JSON, or bare strings (shells love stripping quotes).
    let value: string;
    try {
      JSON.parse(raw);
      value = raw;
    } catch {
      value = JSON.stringify(raw);
    }
    await p.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
    console.log("set", key, "=", value);
  }
  await p.$disconnect();
})();
